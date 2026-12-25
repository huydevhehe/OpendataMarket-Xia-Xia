import {
  EscrowStatus,
  Prisma,
  WalletTxType,
  WalletTxStatus,
} from "@prisma/client";
import prisma from "../utils/prisma";
import { badRequest, conflict, notFound } from "../utils/httpError";

export const OPEN_COMPLAINT_STATUSES = ["PENDING", "SELLER_COMPENSATED", "SELLER_REFUND"] as const;

const listInclude = {
  order: {
    include: {
      dataset: { select: { dataset_id: true, title: true } },
      buyer: { select: { full_name: true, email: true } },
    },
  },
  buyer: { select: { full_name: true, email: true } },
  seller: { select: { full_name: true, email: true } },
} satisfies Prisma.EscrowInclude;

type EscrowWithRelations = Prisma.EscrowGetPayload<{ include: typeof listInclude }>;

const toDto = (e: EscrowWithRelations) => ({
  escrow_id: e.escrow_id,
  order_id: e.order_id,
  amount: e.amount,
  status: e.status,
  release_at: e.release_at,
  created_at: e.created_at,
  released_at: e.released_at,
  release_note: e.release_note,
  extend_note: e.extend_note,
  buyer: e.buyer,
  seller: e.seller,
  dataset: e.order?.dataset ?? null,
});

/** Seller xem các escrow của mình */
export async function getEscrowForSeller(sellerId: string) {
  const list = await prisma.escrow.findMany({
    where: { seller_id: sellerId },
    orderBy: { created_at: "desc" },
    include: listInclude,
  });
  return list.map(toDto);
}

/** Admin: lấy toàn bộ escrow */
export async function getAllEscrowForAdmin() {
  const list = await prisma.escrow.findMany({
    orderBy: { created_at: "desc" },
    include: listInclude,
  });
  return list.map(toDto);
}

/**
 * Đổi trạng thái escrow bằng một lệnh UPDATE có điều kiện.
 * Đây là "khoá": nhiều request song song thì chỉ một request đổi được và được phép đụng vào ví.
 */
async function claimEscrow(
  tx: Prisma.TransactionClient,
  where: Prisma.EscrowWhereInput & { escrow_id: string },
  to: EscrowStatus,
  note: string | null | undefined,
) {
  const claimed = await tx.escrow.updateMany({
    where,
    data: { status: to, released_at: new Date(), release_note: note || undefined },
  });
  if (claimed.count !== 1) {
    const current = await tx.escrow.findUnique({ where: { escrow_id: where.escrow_id } });
    if (!current) throw notFound("Escrow không tồn tại");
    throw conflict("Escrow đã được xử lý hoặc không còn ở trạng thái cho phép");
  }
  return tx.escrow.findUniqueOrThrow({ where: { escrow_id: where.escrow_id } });
}

async function takeFromPending(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
  addToBalance: boolean,
) {
  const moved = await tx.wallet.updateMany({
    where: { user_id: userId, pending_balance: { gte: amount } },
    data: {
      pending_balance: { decrement: amount },
      ...(addToBalance ? { balance: { increment: amount } } : {}),
    },
  });
  if (moved.count !== 1) throw conflict("Số tiền đang giữ của seller không đủ, cần kiểm tra lại ví");
  return tx.wallet.findUniqueOrThrow({ where: { user_id: userId } });
}

/** Giải ngân cho seller: pending_balance -> balance */
export async function releaseInTx(
  tx: Prisma.TransactionClient,
  escrowId: string,
  note: string | null | undefined,
  where: Prisma.EscrowWhereInput = { status: { in: ["HOLDING", "DISPUTED"] } },
) {
  const escrow = await claimEscrow(tx, { ...where, escrow_id: escrowId }, "RELEASED", note);
  const wallet = await takeFromPending(tx, escrow.seller_id, escrow.amount, true);

  await tx.walletTransaction.create({
    data: {
      wallet_id: wallet.wallet_id,
      type: WalletTxType.ESCROW_RELEASE,
      status: WalletTxStatus.COMPLETED,
      amount: escrow.amount,
      description: `Giải ngân escrow cho order ${escrow.order_id}`,
      ref_order_id: escrow.order_id,
    },
  });

  // Admin giải ngân đơn đang khiếu nại nghĩa là bác khiếu nại
  await tx.complaint.updateMany({
    where: { order_id: escrow.order_id, status: { in: [...OPEN_COMPLAINT_STATUSES] } },
    data: { status: "ADMIN_CLOSED" },
  });

  return escrow;
}

/** Hoàn tiền cho buyer, đồng thời thu hồi quyền tải dataset */
export async function refundInTx(
  tx: Prisma.TransactionClient,
  escrowId: string,
  note: string | null | undefined,
) {
  const escrow = await claimEscrow(
    tx,
    { escrow_id: escrowId, status: { in: ["HOLDING", "DISPUTED"] } },
    "REFUNDED",
    note,
  );
  const sellerWallet = await takeFromPending(tx, escrow.seller_id, escrow.amount, false);

  await tx.walletTransaction.create({
    data: {
      wallet_id: sellerWallet.wallet_id,
      type: WalletTxType.ESCROW_REFUND,
      status: WalletTxStatus.COMPLETED,
      // Tiền này đang ở phần giữ hộ, chưa từng vào số dư nên không trừ vào sổ
      amount: 0,
      description: `Đơn ${escrow.order_id} được hoàn cho người mua: NT$ ${escrow.amount} đang giữ hộ, không trừ vào số dư`,
      ref_order_id: escrow.order_id,
    },
  });

  const buyerWallet = await tx.wallet.upsert({
    where: { user_id: escrow.buyer_id },
    create: { user_id: escrow.buyer_id, balance: escrow.amount },
    update: { balance: { increment: escrow.amount } },
  });

  await tx.walletTransaction.create({
    data: {
      wallet_id: buyerWallet.wallet_id,
      type: WalletTxType.ESCROW_REFUND,
      status: WalletTxStatus.COMPLETED,
      amount: escrow.amount,
      description: `Nhận hoàn tiền escrow cho order ${escrow.order_id}`,
      ref_order_id: escrow.order_id,
    },
  });

  await tx.order.update({ where: { order_id: escrow.order_id }, data: { status: "refunded" } });
  await tx.complaint.updateMany({
    where: { order_id: escrow.order_id, status: { in: [...OPEN_COMPLAINT_STATUSES] } },
    data: { status: "ADMIN_REFUNDED" },
  });

  return escrow;
}

export async function adminReleaseEscrow(escrowId: string, note?: string | null) {
  return prisma.$transaction((tx) => releaseInTx(tx, escrowId, note));
}

export async function adminRefundEscrow(escrowId: string, note?: string | null) {
  return prisma.$transaction((tx) => refundInTx(tx, escrowId, note));
}

/** Admin: gia hạn thời gian giam (1–30 ngày) */
export async function adminExtendEscrow(escrowId: string, extraDays: number, note?: string | null) {
  if (!Number.isInteger(extraDays) || extraDays < 1 || extraDays > 30) {
    throw badRequest("Số ngày gia hạn phải là số nguyên từ 1 đến 30");
  }

  return prisma.$transaction(async (tx) => {
    const escrow = await tx.escrow.findUnique({ where: { escrow_id: escrowId } });
    if (!escrow) throw notFound("Escrow không tồn tại");

    const entry = note ? `[+${extraDays} ngày] ${note}` : `[+${extraDays} ngày]`;
    const updated = await tx.escrow.updateMany({
      where: { escrow_id: escrowId, status: { in: ["HOLDING", "DISPUTED"] }, release_at: escrow.release_at },
      data: {
        release_at: new Date(escrow.release_at.getTime() + extraDays * 24 * 60 * 60 * 1000),
        extend_note: escrow.extend_note ? `${escrow.extend_note}\n${entry}` : entry,
      },
    });
    if (updated.count !== 1) throw conflict("Chỉ gia hạn được escrow đang giam hoặc đang khiếu nại");

    return tx.escrow.findUniqueOrThrow({ where: { escrow_id: escrowId } });
  });
}

/**
 * Tự động giải ngân escrow HOLDING đã hết hạn.
 * Escrow đang khiếu nại có status DISPUTED nên không bị quét.
 */
export async function autoReleaseExpiredEscrows() {
  try {
    const expired = await prisma.escrow.findMany({
      where: { status: "HOLDING", release_at: { lte: new Date() } },
      select: { escrow_id: true },
    });

    let count = 0;
    for (const { escrow_id } of expired) {
      try {
        // Kiểm tra lại hạn ngay trong lệnh giành quyền, phòng khi admin vừa gia hạn
        await prisma.$transaction((tx) =>
          releaseInTx(tx, escrow_id, "Hệ thống tự động giải ngân sau khi hết thời gian giam giữ", {
            status: "HOLDING",
            release_at: { lte: new Date() },
          }),
        );
        count++;
      } catch (err) {
        console.error(`[AutoEscrow] Lỗi giải ngân tự động cho escrow ${escrow_id}:`, err);
      }
    }

    if (count > 0) console.log(`[AutoEscrow] Đã tự động giải ngân thành công ${count} escrow.`);
    return count;
  } catch (error) {
    console.error("[AutoEscrow] Lỗi quét giải ngân tự động:", error);
    return 0;
  }
}
