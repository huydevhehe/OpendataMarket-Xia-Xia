import prisma from "../utils/prisma";
import { OPEN_COMPLAINT_STATUSES } from "./escrow.service";

/** Số liệu trang tổng quan của admin */
export const getOverview = async () => {
  const [
    users, sellers, active_datasets, orders, sales, holding,
    pending_deposits, pending_withdraws, pending_sellers, open_complaints, new_messages,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "seller" } }),
    prisma.dataset.count({ where: { is_active: true } }),
    prisma.order.count({ where: { status: "completed" } }),
    prisma.order.aggregate({ _sum: { total_amount: true }, where: { status: "completed" } }),
    prisma.escrow.aggregate({ _sum: { amount: true }, where: { status: { in: ["HOLDING", "DISPUTED"] } } }),
    prisma.walletTransaction.count({ where: { type: "DEPOSIT", status: "PENDING" } }),
    prisma.withdrawRequest.count({ where: { status: "PENDING" } }),
    prisma.sellerVerification.count({ where: { status: "PENDING" } }),
    prisma.complaint.count({ where: { status: { in: [...OPEN_COMPLAINT_STATUSES] } } }),
    prisma.contactMessage.count({ where: { kind: "contact", handled: false } }),
  ]);
  return {
    users, sellers, active_datasets, orders,
    sales_total: sales._sum.total_amount ?? 0,
    holding_total: holding._sum.amount ?? 0,
    pending_deposits, pending_withdraws, pending_sellers, open_complaints, new_messages,
  };
};
