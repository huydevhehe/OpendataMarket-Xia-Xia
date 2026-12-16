"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { apiError } from "@/lib/apiError";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

interface Complaint {
  id: string;
  order_id: string;
  reason: string;
  phone: string;
  status: "PENDING" | "SELLER_COMPENSATED" | "SELLER_REFUND" | "ADMIN_REFUNDED" | "ADMIN_CLOSED";
  buyer?: { full_name: string };
  seller?: { full_name: string };
  order?: { total_amount: number; dataset?: { title: string } | null } | null;
  created_at: string;
}

const STATUS_LABEL: Record<Complaint["status"], { text: string; color: string }> = {
  PENDING: { text: "Chờ seller phản hồi", color: "text-yellow-300" },
  SELLER_COMPENSATED: { text: "Seller: Đã đền bù", color: "text-green-300" },
  SELLER_REFUND: { text: "Seller: Yêu cầu hoàn tiền", color: "text-red-300" },
  ADMIN_REFUNDED: { text: "Admin: Đã hoàn tiền", color: "text-blue-300" },
  ADMIN_CLOSED: { text: "Admin: Đã đóng khiếu nại", color: "text-gray-300" },
};

export default function AdminComplaintPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem("accessToken") || ""}` });

  const load = async () => {
    try {
      const res = await axios.get<Complaint[]>(`${API_URL}/api/complaints/admin`, { headers: authHeader() });
      setComplaints(res.data);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Lỗi!", text: apiError(err, "Không thể tải khiếu nại.") });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resolve = async (complaint: Complaint, action: "refund" | "close") => {
    const refund = action === "refund";
    const confirmed = await Swal.fire({
      icon: "warning",
      title: refund ? "Hoàn tiền cho buyer?" : "Đóng khiếu nại?",
      text: refund
        ? "Tiền đang giữ sẽ trả về ví buyer, không thể hoàn tác."
        : "Khiếu nại bị đóng, tiền tiếp tục giữ tới hạn rồi giải ngân cho seller.",
      showCancelButton: true,
      confirmButtonText: "Xác nhận",
      cancelButtonText: "Huỷ",
    });
    if (!confirmed.isConfirmed) return;

    setBusyId(complaint.id);
    try {
      await axios.patch(`${API_URL}/api/complaints/${complaint.id}/admin/${action}`, {}, { headers: authHeader() });
      Swal.fire({ icon: "success", title: refund ? "Đã hoàn tiền buyer" : "Đã đóng khiếu nại" });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Lỗi!", text: apiError(err, "Thao tác không thành công.") });
    } finally {
      await load();
      setBusyId(null);
    }
  };

  if (loading) return <p className="text-center text-gray-400">Đang tải...</p>;
  if (complaints.length === 0) return <p className="text-center text-gray-400">Không có khiếu nại nào.</p>;

  return (
    <div className="space-y-4 mt-4">
      <h1 className="text-2xl font-bold text-red-400">📛 Quản lý khiếu nại</h1>

      {complaints.map((c) => {
        const open = c.status !== "ADMIN_REFUNDED" && c.status !== "ADMIN_CLOSED";
        return (
          <Card key={c.id} className="bg-gray-900/60 border border-gray-700">
            <CardHeader>
              <CardTitle className="text-white">
                Khiếu nại đơn hàng: <span className="text-cyan-300">{c.order_id}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-gray-300 space-y-2">
              <p>📦 Dataset: {c.order?.dataset?.title || "—"}</p>
              <p>💰 Số tiền: NT$ {c.order?.total_amount?.toLocaleString() ?? "—"} 元</p>
              <p>📄 Lý do: {c.reason}</p>
              <p>👤 Buyer: <span className="text-cyan-300">{c.buyer?.full_name}</span></p>
              <p>🏪 Seller: <span className="text-purple-300">{c.seller?.full_name}</span></p>
              <p>📱 SĐT Buyer: {c.phone}</p>
              <p className="mt-2 text-sm">
                <span className="font-semibold">Trạng thái: </span>
                <span className={STATUS_LABEL[c.status]?.color}>{STATUS_LABEL[c.status]?.text ?? c.status}</span>
              </p>

              {open && (
                <div className="flex gap-3 pt-3">
                  <Button
                    className="bg-red-600 hover:bg-red-700"
                    disabled={busyId === c.id}
                    onClick={() => resolve(c, "refund")}
                  >
                    Duyệt hoàn tiền
                  </Button>
                  <Button
                    className="bg-green-600 hover:bg-green-700"
                    disabled={busyId === c.id}
                    onClick={() => resolve(c, "close")}
                  >
                    Đóng khiếu nại
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
