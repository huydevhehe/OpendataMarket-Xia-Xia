// be/src/services/wallet.service.ts
import { WalletTxType, WalletTxStatus } from "@prisma/client";
import { UserPayload } from "../middleware/VerifyToken";
import prisma from "../utils/prisma";
import { badRequest, notFound, optionalString, requireString } from "../utils/httpError";

const MAX_BALANCE = 2_000_000_000; // cột Int 32-bit

/** Nội dung chuyển khoản riêng của từng người, để admin biết ai vừa chuyển tiền */
export const transferCode = (userId: string) => `ODM${userId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

const ensureWallet = (userId: string) =>
  prisma.wallet.upsert({ where: { user_id: userId }, create: { user_id: userId }, update: {} });

export const getMyWallet = async (user: UserPayload) => {
  const wallet = await ensureWallet(user.user_id);
  const txns = await prisma.walletTransaction.findMany({
    where: { wallet_id: wallet.wallet_id },
    orderBy: { created_at: "desc" },
    take: 50,
  });
  return {
    wallet,
    transactions: txns,
    transfer_code: transferCode(user.user_id),
  };
};

// ADMIN: xem tất cả ví
export const adminGetAllWallets = async () => {
  // Tài khoản cũ chưa mở trang ví vẫn phải hiện để admin thao tác được
  const missing = await prisma.user.findMany({ where: { wallet: null }, select: { user_id: true } });
  if (missing.length) {
    await prisma.wallet.createMany({ data: missing, skipDuplicates: true });
  }

  return prisma.wallet.findMany({
    include: {
      user: {
        select: {
          user_id: true,
          full_name: true,
          email: true,
          role: true,
        },
      },
    },
    orderBy: { created_at: "desc" },
  });
};

// ADMIN: cộng / trừ tiền khả dụng
export const adminAdjustWallet = async (
  rawUserId: unknown,
  rawDelta: unknown,
  rawReason: unknown,
  adminId: string,
) => {
  const userId = requireString(rawUserId, "user_id", 100);
  const delta = typeof rawDelta === "number" || typeof rawDelta === "string" ? Number(rawDelta) : NaN;
  if (!Number.isSafeInteger(delta) || delta === 0 || Math.abs(delta) > MAX_BALANCE) {
    throw badRequest("amountDelta phải là số nguyên khác 0");
  }
  const reason = optionalString(rawReason, "Lý do", 500);

  if (!(await prisma.user.findUnique({ where: { user_id: userId } }))) {
    throw notFound("Không tìm thấy người dùng");
  }
  await ensureWallet(userId);

  return prisma.$transaction(async (tx) => {
    const changed = await tx.wallet.updateMany({
      where: {
        user_id: userId,
        balance: delta < 0 ? { gte: -delta } : { lte: MAX_BALANCE - delta },
      },
      data: { balance: { increment: delta } },
    });
    if (changed.count !== 1) {
      throw badRequest(delta < 0 ? "Số dư không đủ để trừ" : "Số dư vượt quá giới hạn");
    }

    const updated = await tx.wallet.findUniqueOrThrow({ where: { user_id: userId } });
    const label = reason || `Admin điều chỉnh số dư (${delta > 0 ? "cộng" : "trừ"})`;
    await tx.walletTransaction.create({
      data: {
        wallet_id: updated.wallet_id,
        type: WalletTxType.ADJUST,
        status: WalletTxStatus.COMPLETED,
        amount: delta,
        description: `${label} (AdminID: ${adminId})`,
      },
    });

    return updated;
  });
};
