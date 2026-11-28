import { PrismaClient, WalletTxType, WalletTxStatus } from "@prisma/client";

const prisma = new PrismaClient();

export const createDepositRequest = async (userId: string, amount: number) => {
  if (amount < 100) {
    throw new Error("單筆儲值最低金額為 NT$ 100 元 (Số tiền nạp tối thiểu là NT$ 100)");
  }

  // Đảm bảo user có ví
  let wallet = await prisma.wallet.findUnique({ where: { user_id: userId } });
  if (!wallet) {
    wallet = await prisma.wallet.create({ data: { user_id: userId } });
  }

  // Tạo transaction PENDING
  return prisma.walletTransaction.create({
    data: {
      wallet_id: wallet.wallet_id,
      type: WalletTxType.DEPOSIT,
      status: WalletTxStatus.PENDING,
      amount: amount,
      description: "Yêu cầu nạp tiền thủ công (Chờ duyệt)",
    },
  });
};

export const getPendingDeposits = async () => {
  return prisma.walletTransaction.findMany({
    where: {
      type: WalletTxType.DEPOSIT,
      status: WalletTxStatus.PENDING,
    },
    include: {
      wallet: {
        include: {
          user: {
            select: {
              user_id: true,
              full_name: true,
              email: true,
            },
          },
        },
      },
    },
    orderBy: { created_at: "desc" },
  });
};

export const adminApproveDeposit = async (txId: string, adminId: string) => {
  return prisma.$transaction(async (tx) => {
    const transaction = await tx.walletTransaction.findUnique({
      where: { wallet_tx_id: txId },
      include: { wallet: true },
    });

    if (!transaction) throw new Error("Không tìm thấy giao dịch");
    if (transaction.status !== WalletTxStatus.PENDING) {
      throw new Error("Giao dịch này đã được xử lý từ trước");
    }

    // 1. Cộng tiền vào ví
    await tx.wallet.update({
      where: { wallet_id: transaction.wallet_id },
      data: {
        balance: { increment: transaction.amount },
      },
    });

    // 2. Cập nhật trạng thái transaction
    return tx.walletTransaction.update({
      where: { wallet_tx_id: txId },
      data: {
        status: WalletTxStatus.COMPLETED,
        description: `Đã được admin duyệt nạp tiền (AdminID: ${adminId})`,
      },
    });
  });
};

export const adminRejectDeposit = async (txId: string) => {
  return prisma.walletTransaction.update({
    where: { wallet_tx_id: txId },
    data: {
      status: WalletTxStatus.FAILED,
      description: "Yêu cầu nạp tiền đã bị Admin từ chối",
    },
  });
};
