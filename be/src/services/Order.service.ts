// be/src/services/Order.service.ts
import {
  PaymentMethod,
  PaymentStatus,
  WalletTxType,
  WalletTxStatus,
} from "@prisma/client";
import { UserPayload } from "../middleware/VerifyToken";
import prisma from "../utils/prisma";
import { badRequest, conflict, forbidden, notFound, requireString } from "../utils/httpError";

export const getAll = async (user: UserPayload) => {
  if (user.role === "admin") {
    return await prisma.order.findMany({ include: { dataset: true } });
  }
  const where =
    user.role === "seller" ? { dataset: { seller_id: user.user_id } } : { buyer_id: user.user_id };

  return await prisma.order.findMany({
    where,
    include: { dataset: true, complaint: true, escrow: true, buyer: { select: { full_name: true } } },
    orderBy: { created_at: "desc" },
  });
};

export const getById = async (id: string, user: UserPayload) => {
  const order = await prisma.order.findUnique({
    where: { order_id: id },
    include: { dataset: true, complaint: true, escrow: true },
  });

  if (!order) throw notFound("Order not found");
  if (user.role === "buyer" && order.buyer_id !== user.user_id) throw forbidden("Not allowed");
  if (user.role === "seller" && order.dataset.seller_id !== user.user_id && order.buyer_id !== user.user_id) {
    throw forbidden("Not allowed");
  }

  return order;
};

export const create = async (data: any, buyerId: string) => {
  const datasetId = requireString(data?.dataset_id, "dataset_id", 100);

  return await prisma.$transaction(async (tx) => {
    const dataset = await tx.dataset.findUnique({ where: { dataset_id: datasetId } });

    if (!dataset || !dataset.is_active || dataset.price_vnd == null) {
      throw badRequest("資料集不存在或尚未設定價格 (Dataset không tồn tại, đã bị ẩn hoặc chưa có giá NT$)");
    }

    const amount = Math.round(dataset.price_vnd);
    if (amount <= 0) throw badRequest("Giá dataset không hợp lệ");

    await tx.wallet.upsert({ where: { user_id: buyerId }, create: { user_id: buyerId }, update: {} });

    // Trừ tiền trước bằng một lệnh có điều kiện; lệnh này khoá dòng ví nên các lần bấm "mua" xếp hàng nhau
    const paid = await tx.wallet.updateMany({
      where: { user_id: buyerId, balance: { gte: amount } },
      data: { balance: { decrement: amount } },
    });
    if (paid.count !== 1) throw badRequest("Số dư ví không đủ, vui lòng nạp thêm tiền");

    const owned = await tx.order.findFirst({
      where: { buyer_id: buyerId, dataset_id: datasetId, status: PaymentStatus.completed },
    });
    if (owned) throw conflict("Bạn đã mua dataset này rồi");

    const order = await tx.order.create({
      data: {
        buyer_id: buyerId,
        dataset_id: datasetId,
        payment_method: PaymentMethod.VND,
        status: PaymentStatus.completed,
        bank_ref: `WALLET_${Date.now()}`,
        total_amount: amount,
      },
      include: { dataset: true },
    });

    const buyerWallet = await tx.wallet.findUniqueOrThrow({ where: { user_id: buyerId } });
    await tx.walletTransaction.create({
      data: {
        wallet_id: buyerWallet.wallet_id,
        type: WalletTxType.PURCHASE,
        status: WalletTxStatus.COMPLETED,
        amount: -amount,
        description: `Mua dataset ${dataset.title}`,
        ref_order_id: order.order_id,
      },
    });

    await tx.wallet.upsert({
      where: { user_id: dataset.seller_id },
      create: { user_id: dataset.seller_id, pending_balance: amount },
      update: { pending_balance: { increment: amount } },
    });

    await tx.escrow.create({
      data: {
        order_id: order.order_id,
        buyer_id: buyerId,
        seller_id: dataset.seller_id,
        amount,
        status: "HOLDING",
        release_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      },
    });

    return order;
  });
};

// Seller chỉ xác nhận/huỷ đơn còn pending của dataset mình bán
export const update = async (id: string, data: any, user: UserPayload) => {
  if (user.role !== "seller") throw forbidden("Only seller can update orders");
  if (data?.status !== "completed" && data?.status !== "failed") throw badRequest("Trạng thái không hợp lệ");

  const changed = await prisma.order.updateMany({
    where: { order_id: id, status: PaymentStatus.pending, dataset: { seller_id: user.user_id } },
    data: { status: data.status },
  });
  if (changed.count !== 1) throw conflict("Chỉ xác nhận được đơn đang chờ của dataset bạn bán");

  return prisma.order.findUniqueOrThrow({ where: { order_id: id } });
};

export const remove = async (id: string) => {
  return await prisma.order.delete({ where: { order_id: id } });
};
