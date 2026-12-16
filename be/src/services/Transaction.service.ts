import { ConfirmStatus } from "@prisma/client";
import { UserPayload } from "../middleware/VerifyToken";
import prisma from "../utils/prisma";
import { badRequest, forbidden, notFound, optionalString, requireString } from "../utils/httpError";

const parseStatus = (value: unknown): ConfirmStatus => {
  if (value !== "waiting" && value !== "confirmed" && value !== "failed") {
    throw badRequest("Trạng thái giao dịch không hợp lệ");
  }
  return value;
};

// Lấy tất cả transaction
export const getAll = async () => {
  return await prisma.transaction.findMany();
};

// Lấy transaction theo id (buyer chỉ được xem txn của mình, seller xem txn liên quan đến dataset mình bán, admin xem tất cả)
export const getById = async (id: string, user: UserPayload) => {
  const txn = await prisma.transaction.findUnique({
    where: { transaction_id: id },
    include: { order: { include: { dataset: true } } },
  });

  if (!txn) throw notFound("Transaction not found");
  if (user.role === "buyer" && txn.order.buyer_id !== user.user_id) throw forbidden("Not allowed");
  if (user.role === "seller" && txn.order.dataset.seller_id !== user.user_id) throw forbidden("Not allowed");

  return txn;
};

// Tạo transaction: seller của dataset hoặc admin
export const create = async (data: any, user: UserPayload) => {
  const order_id = requireString(data?.order_id, "order_id", 100);
  const order = await prisma.order.findUnique({ where: { order_id }, include: { dataset: true } });

  if (!order) throw notFound("Order not found");
  if (user.role !== "admin" && order.dataset.seller_id !== user.user_id) throw forbidden("Not allowed");

  return await prisma.transaction.create({
    data: {
      order_id,
      status: data.status === undefined ? "waiting" : parseStatus(data.status),
      bank_ref: optionalString(data.bank_ref, "bank_ref", 200),
      tx_hash: optionalString(data.tx_hash, "tx_hash", 200),
    },
  });
};

// Cập nhật transaction (admin)
export const update = async (id: string, data: any) => {
  if (!(await prisma.transaction.findUnique({ where: { transaction_id: id } }))) {
    throw notFound("Transaction not found");
  }
  return await prisma.transaction.update({
    where: { transaction_id: id },
    data: {
      status: data?.status === undefined ? undefined : parseStatus(data.status),
      bank_ref: optionalString(data?.bank_ref, "bank_ref", 200),
      tx_hash: optionalString(data?.tx_hash, "tx_hash", 200),
    },
  });
};

// Xóa transaction (admin)
export const remove = async (id: string) => {
  return await prisma.transaction.delete({ where: { transaction_id: id } });
};
