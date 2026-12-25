import { WalletTxType, WalletTxStatus } from "@prisma/client";
import prisma from "../utils/prisma";
import { transferCode } from "./wallet.service";
import { badRequest, conflict, notFound, toPositiveInt } from "../utils/httpError";

const MIN_DEPOSIT = 100;
const MAX_DEPOSIT = 10_000_000;

export const createDepositRequest = async (userId: string, rawAmount: unknown) => {
  const amount = toPositiveInt(rawAmount, "Số tiền nạp", MAX_DEPOSIT);
  if (amount < MIN_DEPOSIT) {
    throw badRequest("單筆儲值最低金額為 NT$ 100 元 (Số tiền nạp tối thiểu là NT$ 100)");
  }

  // Đảm bảo user có ví
  const wallet = await prisma.wallet.upsert({ where: { user_id: userId }, create: { user_id: userId }, update: {} });

  return prisma.walletTransaction.create({
    data: {
      wallet_id: wallet.wallet_id,
      type: WalletTxType.DEPOSIT,
      status: WalletTxStatus.PENDING,
      amount,
      description: "Yêu cầu nạp tiền thủ công (Chờ duyệt)",
    },
  });
};

export const getPendingDeposits = async () => {
  const pending = await prisma.walletTransaction.findMany({
    where: {
      type: WalletTxType.DEPOSIT,
      status: WalletTxStatus.PENDING,
    },
    include: {
      wallet: {
        include: {
          user: { select: { user_id: true, full_name: true, email: true } },
        },
      },
    },
    orderBy: { created_at: "desc" },
  });
  return pending.map((p) => ({ ...p, transfer_code: transferCode(p.wallet.user_id) }));
};

// Chỉ DEPOSIT đang PENDING mới đổi được trạng thái, và chỉ một request thắng
const claimDeposit = async (
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  txId: string,
  status: WalletTxStatus,
  description: string,
) => {
  const claimed = await tx.walletTransaction.updateMany({
    where: { wallet_tx_id: txId, type: WalletTxType.DEPOSIT, status: WalletTxStatus.PENDING },
    data: { status, description },
  });
  if (claimed.count !== 1) {
    const current = await tx.walletTransaction.findUnique({ where: { wallet_tx_id: txId } });
    if (!current || current.type !== WalletTxType.DEPOSIT) throw notFound("Không tìm thấy yêu cầu nạp tiền");
    throw conflict("Giao dịch này đã được xử lý từ trước");
  }
  return tx.walletTransaction.findUniqueOrThrow({ where: { wallet_tx_id: txId } });
};

export const adminApproveDeposit = async (txId: string, adminId: string) => {
  return prisma.$transaction(async (tx) => {
    const transaction = await claimDeposit(
      tx,
      txId,
      WalletTxStatus.COMPLETED,
      `Đã được admin duyệt nạp tiền (AdminID: ${adminId})`,
    );
    await tx.wallet.update({
      where: { wallet_id: transaction.wallet_id },
      data: { balance: { increment: transaction.amount } },
    });
    return transaction;
  });
};

export const adminRejectDeposit = async (txId: string, adminId: string) => {
  return prisma.$transaction((tx) =>
    claimDeposit(tx, txId, WalletTxStatus.FAILED, `Yêu cầu nạp tiền đã bị Admin từ chối (AdminID: ${adminId})`),
  );
};
