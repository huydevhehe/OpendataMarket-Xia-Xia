import prisma from "../utils/prisma";
import { badRequest, conflict, notFound, requireString } from "../utils/httpError";
import { OPEN_COMPLAINT_STATUSES, refundInTx } from "./escrow.service";

const openStatus = { in: [...OPEN_COMPLAINT_STATUSES] };

// ==================== CREATE ====================
// Buyer chỉ khiếu nại đơn của chính mình; seller_id lấy từ đơn hàng, không nhận từ client.
export async function createComplaint(buyerId: string, body: any) {
  const order_id = requireString(body?.order_id, "Mã đơn hàng", 100);
  const reason = requireString(body?.reason, "Lý do", 1000);
  const phone = requireString(body?.phone, "Số điện thoại", 30);

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { order_id },
      include: { dataset: true, complaint: true },
    });
    if (!order || order.buyer_id !== buyerId) throw notFound("Không tìm thấy đơn hàng của bạn");
    if (order.complaint) throw conflict("Đơn hàng này đã có khiếu nại");

    // Đóng băng tiền: escrow chuyển sang DISPUTED nên không tự giải ngân
    const frozen = await tx.escrow.updateMany({
      where: { order_id, status: "HOLDING" },
      data: { status: "DISPUTED" },
    });
    if (frozen.count !== 1) {
      // Bấm hai lần: lần trước vừa tạo xong khiếu nại nên escrow đã đổi trạng thái
      if (await tx.complaint.findUnique({ where: { order_id } })) throw conflict("Đơn hàng này đã có khiếu nại");
      throw conflict("Đơn hàng đã giải ngân hoặc đã hoàn tiền, không thể khiếu nại");
    }

    return tx.complaint.create({
      data: { order_id, buyer_id: buyerId, seller_id: order.dataset.seller_id, reason, phone },
    });
  });
}

// ==================== SELLER RESPOND ====================
export async function sellerRespond(id: string, sellerId: string, action: unknown) {
  if (action !== "COMPENSATED" && action !== "REQUEST_REFUND") {
    throw badRequest("Hành động không hợp lệ");
  }

  const updated = await prisma.complaint.updateMany({
    where: { id, seller_id: sellerId, status: "PENDING" },
    data: {
      seller_action: action,
      status: action === "COMPENSATED" ? "SELLER_COMPENSATED" : "SELLER_REFUND",
    },
  });
  if (updated.count !== 1) {
    const current = await prisma.complaint.findUnique({ where: { id } });
    if (!current || current.seller_id !== sellerId) throw notFound("Không tìm thấy khiếu nại");
    throw conflict("Khiếu nại này đã được phản hồi hoặc đã xử lý");
  }
  return prisma.complaint.findUniqueOrThrow({ where: { id } });
}

// ==================== ADMIN ====================
async function claimComplaint(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  id: string,
  status: "ADMIN_REFUNDED" | "ADMIN_CLOSED",
) {
  // Luôn khoá escrow trước rồi mới tới complaint (cùng thứ tự với giải ngân / hoàn tiền) để không deadlock
  await tx.$queryRaw`SELECT 1 FROM "Escrow" e JOIN "Complaint" c ON c.order_id = e.order_id WHERE c.id = ${id} FOR UPDATE OF e`;
  const claimed = await tx.complaint.updateMany({ where: { id, status: openStatus }, data: { status } });
  if (claimed.count !== 1) {
    if (!(await tx.complaint.findUnique({ where: { id } }))) throw notFound("Không tìm thấy khiếu nại");
    throw conflict("Khiếu nại này đã được xử lý");
  }
  return tx.complaint.findUniqueOrThrow({ where: { id } });
}

// Escrow luôn lấy theo đơn của khiếu nại, không nhận escrow_id từ client
export async function adminRefund(id: string) {
  return prisma.$transaction(async (tx) => {
    const complaint = await claimComplaint(tx, id, "ADMIN_REFUNDED");
    const escrow = await tx.escrow.findUnique({ where: { order_id: complaint.order_id } });
    if (!escrow) throw conflict("Đơn hàng này không có tiền đang giữ để hoàn");
    await refundInTx(tx, escrow.escrow_id, "Hoàn tiền theo khiếu nại");
    return complaint;
  });
}

export async function adminCloseComplaint(id: string) {
  return prisma.$transaction(async (tx) => {
    const complaint = await claimComplaint(tx, id, "ADMIN_CLOSED");
    // Bỏ đóng băng: tiền tiếp tục giữ tới hạn rồi giải ngân như bình thường
    await tx.escrow.updateMany({
      where: { order_id: complaint.order_id, status: "DISPUTED" },
      data: { status: "HOLDING" },
    });
    return complaint;
  });
}

// Lấy khiếu nại cho Seller
export async function getComplaintsForSeller(sellerId: string) {
  return prisma.complaint.findMany({
    where: { seller_id: sellerId },
    orderBy: { created_at: "desc" },
    include: {
      buyer: { select: { full_name: true } },
      seller: { select: { full_name: true } },
      order: true,
    },
  });
}

export async function getAdminComplaints() {
  return prisma.complaint.findMany({
    orderBy: { created_at: "desc" },
    include: {
      buyer: { select: { full_name: true, email: true } },
      seller: { select: { full_name: true, email: true } },
      order: { include: { escrow: true, dataset: { select: { title: true } } } },
    },
  });
}
