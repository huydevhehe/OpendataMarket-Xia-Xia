// be/src/services/withdraw.service.ts
import {
  Prisma,
  WithdrawStatus,
  WalletTxType,
  WalletTxStatus,
} from "@prisma/client";
import { UserPayload } from "../middleware/VerifyToken";
import prisma from "../utils/prisma";
import { badRequest, conflict, notFound, optionalString, requireString, toPositiveInt } from "../utils/httpError";

const MIN_WITHDRAW = 100;

// Seller tạo yêu cầu rút tiền
export const createWithdrawRequest = async (
  user: UserPayload,
  rawAmount: unknown,
  rawNote?: unknown,
) => {
  const amount = toPositiveInt(rawAmount, "Số tiền rút");
  if (amount < MIN_WITHDRAW) throw badRequest(`Số tiền rút tối thiểu là NT$ ${MIN_WITHDRAW}`);
  const note = optionalString(rawNote, "Ghi chú", 500);

  const seller = await prisma.user.findUnique({ where: { user_id: user.user_id } });
  if (!seller?.bank_account) {
    throw badRequest("Vui lòng cập nhật tài khoản ngân hàng trong hồ sơ trước khi rút tiền");
  }

  return prisma.$transaction(async (tx) => {
    // 1. Chuyển từ balance sang pending_balance, chỉ khi còn đủ tiền (một lệnh duy nhất)
    const held = await tx.wallet.updateMany({
      where: { user_id: user.user_id, balance: { gte: amount } },
      data: {
        balance: { decrement: amount },
        pending_balance: { increment: amount },
      },
    });
    if (held.count !== 1) throw badRequest("Số dư ví không đủ để rút");
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { user_id: user.user_id } });

    // 2. Tạo WithdrawRequest
    const request = await tx.withdrawRequest.create({
      data: {
        user_id: user.user_id,
        amount,
        status: WithdrawStatus.PENDING,
        note,
      },
    });

    // 3. Ghi sổ ở trạng thái chờ; admin duyệt hay từ chối thì chính dòng này đổi trạng thái
    await tx.walletTransaction.create({
      data: {
        wallet_id: wallet.wallet_id,
        type: WalletTxType.WITHDRAW_REQ,
        status: WalletTxStatus.PENDING,
        amount: -amount,
        description: "Seller yêu cầu rút tiền",
        bank_reference: request.withdraw_id,
      },
    });
    return request;
  });
};

// Seller xem lịch sử rút tiền của mình
export const getMyWithdrawRequests = async (user: UserPayload) => {
  return prisma.withdrawRequest.findMany({
    where: { user_id: user.user_id },
    orderBy: { created_at: "desc" },
  });
};

// Admin xem tất cả yêu cầu rút (kèm tài khoản ngân hàng để chuyển khoản)
export const adminGetAllWithdrawRequests = async () => {
  return prisma.withdrawRequest.findMany({
    orderBy: { created_at: "desc" },
    include: {
      user: {
        select: {
          user_id: true,
          full_name: true,
          email: true,
          role: true,
          bank_name: true,
          bank_account: true,
          bank_user_name: true,
        },
      },
      admin: {
        select: {
          user_id: true,
          full_name: true,
          email: true,
        },
      },
    },
  });
};

// Đổi PENDING -> APPROVED/REJECTED bằng một lệnh có điều kiện: chỉ một thao tác thắng
const claimRequest = async (
  tx: Prisma.TransactionClient,
  withdraw_id: string,
  data: Prisma.WithdrawRequestUncheckedUpdateManyInput,
) => {
  const claimed = await tx.withdrawRequest.updateMany({
    where: { withdraw_id, status: WithdrawStatus.PENDING },
    data: { ...data, processed_at: new Date() },
  });
  if (claimed.count !== 1) {
    if (!(await tx.withdrawRequest.findUnique({ where: { withdraw_id } }))) {
      throw notFound("Yêu cầu rút không tồn tại");
    }
    throw conflict("Yêu cầu rút đã được xử lý");
  }
  return tx.withdrawRequest.findUniqueOrThrow({ where: { withdraw_id } });
};

const moveFromPending = async (
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
  refund: boolean,
) => {
  const moved = await tx.wallet.updateMany({
    where: { user_id: userId, pending_balance: { gte: amount } },
    data: {
      pending_balance: { decrement: amount },
      ...(refund ? { balance: { increment: amount } } : {}),
    },
  });
  if (moved.count !== 1) throw conflict("pending_balance không đủ, cần kiểm tra lại ví");
  return tx.wallet.findUniqueOrThrow({ where: { user_id: userId } });
};

// Đổi trạng thái dòng sổ của yêu cầu rút. Trả false với yêu cầu tạo từ bản cũ (sổ chưa gắn mã).
const settleLedger = async (
  tx: Prisma.TransactionClient,
  walletId: string,
  withdrawId: string,
  status: WalletTxStatus,
  description: string,
) => {
  const settled = await tx.walletTransaction.updateMany({
    where: { wallet_id: walletId, type: WalletTxType.WITHDRAW_REQ, bank_reference: withdrawId },
    data: { status, description },
  });
  return settled.count === 1;
};

// Admin approve
export const adminApproveWithdraw = async (rawId: unknown, adminId: string) => {
  const withdraw_id = requireString(rawId, "withdraw_id", 100);
  return prisma.$transaction(async (tx) => {
    const request = await claimRequest(tx, withdraw_id, { status: WithdrawStatus.APPROVED, admin_id: adminId });
    // Tiền đã bị trừ khỏi balance khi tạo request, giờ chỉ giảm pending_balance
    const wallet = await moveFromPending(tx, request.user_id, request.amount, false);

    const description = `Admin xác nhận đã chuyển NT$ ${request.amount}`;
    if (!(await settleLedger(tx, wallet.wallet_id, withdraw_id, WalletTxStatus.COMPLETED, description))) {
      await tx.walletTransaction.create({
        data: {
          wallet_id: wallet.wallet_id,
          type: WalletTxType.WITHDRAW_DONE,
          status: WalletTxStatus.COMPLETED,
          amount: 0,
          description,
        },
      });
    }

    return request;
  });
};

// Admin reject
export const adminRejectWithdraw = async (rawId: unknown, adminId: string, rawNote?: unknown) => {
  const withdraw_id = requireString(rawId, "withdraw_id", 100);
  const note = optionalString(rawNote, "Ghi chú", 500);
  return prisma.$transaction(async (tx) => {
    const request = await claimRequest(tx, withdraw_id, {
      status: WithdrawStatus.REJECTED,
      admin_id: adminId,
      ...(note ? { note } : {}),
    });
    const wallet = await moveFromPending(tx, request.user_id, request.amount, true);

    const description = "Yêu cầu rút bị từ chối, hoàn lại số dư";
    if (!(await settleLedger(tx, wallet.wallet_id, withdraw_id, WalletTxStatus.FAILED, description))) {
      await tx.walletTransaction.create({
        data: {
          wallet_id: wallet.wallet_id,
          type: WalletTxType.ADJUST,
          status: WalletTxStatus.COMPLETED,
          amount: request.amount,
          description,
        },
      });
    }

    return request;
  });
};
