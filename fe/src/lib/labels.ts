import { tr } from "@/lib/i18n";
// Tên hiển thị của các mã trạng thái, dùng chung cho người mua, người bán và admin

export function orderStatusLabel(status: string): string {
  switch (status) {
    case "completed":
      return tr("Thành công");
    case "refunded":
      return tr("Đã hoàn tiền");
    case "cancelled":
    case "failed":
      return tr("Đã hủy");
    case "pending":
      return tr("Đang xử lý");
    default:
      return status;
  }
}

/** Mọi đơn đều trừ từ ví; "VND" là tên mã cũ trong DB, không phải đồng Việt Nam */
export function paymentMethodLabel(method: string): string {
  return method === "ETH" ? "ETH" : tr("Ví trên sàn (NT$)");
}

export function complaintStatusLabel(status: string): string {
  switch (status) {
    case "PENDING":
      return tr("Chờ người bán phản hồi");
    case "SELLER_COMPENSATED":
      return tr("Người bán báo đã xử lý, chờ admin duyệt");
    case "SELLER_REFUND":
      return tr("Người bán đồng ý hoàn tiền, chờ admin duyệt");
    case "ADMIN_REFUNDED":
      return tr("Admin đã hoàn tiền cho người mua");
    case "ADMIN_CLOSED":
      return tr("Admin đã đóng khiếu nại");
    default:
      return status;
  }
}
