// be/src/services/wallet.service.ts
import {
  PrismaClient,
  WalletTxType,
  WalletTxStatus,
} from "@prisma/client";
import { UserPayload } from "../middleware/VerifyToken";

const prisma = new PrismaClient();

const ensureWallet = async (userId: string) => {
  let wallet = await prisma.wallet.findUnique({ where: { user_id: userId } });
  if (!wallet) {
    wallet = await prisma.wallet.create({
      data: {
        user_id: userId,
      },
    });
  }
  return wallet;
};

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
  };
};

// ADMIN: xem tất cả ví
export const adminGetAllWallets = async () => {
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
  userId: string,
  amountDelta: number,
  reason?: string,
) => {
  if (!amountDelta) throw new Error("amountDelta phải khác 0");

  return prisma.$transaction(async (tx) => {
    let wallet = await tx.wallet.findUnique({ where: { user_id: userId } });
    if (!wallet) {
      wallet = await tx.wallet.create({ data: { user_id: userId } });
    }

    const updated = await tx.wallet.update({
      where: { wallet_id: wallet.wallet_id },
      data: {
        balance: { increment: amountDelta },
      },
    });

    await tx.walletTransaction.create({
      data: {
        wallet_id: wallet.wallet_id,
        type: WalletTxType.ADJUST,
        status: WalletTxStatus.COMPLETED,
        amount: amountDelta,
        description:
          reason ||
          `Admin điều chỉnh số dư (${amountDelta > 0 ? "cộng" : "trừ"})`,
      },
    });

    return updated;
  });
};
