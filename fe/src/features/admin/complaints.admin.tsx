"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { complaintStatusLabel } from "@/lib/labels";
import LoadError from "@/components/LoadError";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { apiError } from "@/lib/apiError";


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

const STATUS_COLOR: Record<Complaint["status"], string> = {
  PENDING: "text-yellow-300",
  SELLER_COMPENSATED: "text-green-300",
  SELLER_REFUND: "text-red-300",
  ADMIN_REFUNDED: "text-blue-300",
  ADMIN_CLOSED: "text-gray-300",
};

export default function AdminComplaintPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const authHeader = () => ({ Authorization: `Bearer ${getToken()}` });

  const load = async () => {
    try {
      const res = await axios.get<Complaint[]>(`${API_BASE}/api/complaints/admin`, { headers: authHeader() });
      setComplaints(res.data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err);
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
      title: refund ? tr("Hoàn tiền cho buyer?") : tr("Đóng khiếu nại?"),
      text: refund
        ? tr("Tiền đang giữ sẽ trả về ví buyer, không thể hoàn tác.")
        : tr("Khiếu nại bị đóng, tiền tiếp tục giữ tới hạn rồi giải ngân cho seller."),
      showCancelButton: true,
      confirmButtonText: tr("Xác nhận"),
      cancelButtonText: tr("Huỷ"),
    });
    if (!confirmed.isConfirmed) return;

    setBusyId(complaint.id);
    try {
      await axios.patch(`${API_BASE}/api/complaints/${complaint.id}/admin/${action}`, {}, { headers: authHeader() });
      Swal.fire({ icon: "success", title: refund ? tr("Đã hoàn tiền buyer") : tr("Đã đóng khiếu nại") });
    } catch (err) {
      Swal.fire({ icon: "error", title: tr("Lỗi!"), text: apiError(err, tr("Thao tác không thành công.")) });
    } finally {
      await load();
      setBusyId(null);
    }
  };

  if (loading) return <p className="text-center text-gray-400">{tr("Đang tải...")}</p>;
  if (loadError) return <LoadError error={loadError} onRetry={load} />;
  if (complaints.length === 0) return <p className="text-center text-gray-400">{tr("Không có khiếu nại nào.")}</p>;

  return (
    <div className="space-y-4 mt-4">
      <h1 className="text-2xl font-bold text-red-400">{tr("📛 Quản lý khiếu nại")}</h1>

      {complaints.map((c) => {
        const open = c.status !== "ADMIN_REFUNDED" && c.status !== "ADMIN_CLOSED";
        return (
          <Card key={c.id} className="bg-gray-900/60 border border-gray-700">
            <CardHeader>
              <CardTitle className="text-white">
                {tr("Khiếu nại đơn hàng:")} <span className="text-cyan-300">{c.order_id}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-gray-300 space-y-2">
              <p>{tr("📦 Dataset:")} {c.order?.dataset?.title || "—"}</p>
              <p>{tr("💰 Số tiền: NT$")} {c.order?.total_amount?.toLocaleString() ?? "—"} 元</p>
              <p>{tr("📄 Lý do:")} {c.reason}</p>
              <p>{tr("👤 Buyer:")} <span className="text-cyan-300">{c.buyer?.full_name}</span></p>
              <p>{tr("🏪 Seller:")} <span className="text-purple-300">{c.seller?.full_name}</span></p>
              <p>{tr("📱 SĐT Buyer:")} {c.phone}</p>
              <p className="mt-2 text-sm">
                <span className="font-semibold">{tr("Trạng thái:")} </span>
                <span className={STATUS_COLOR[c.status]}>{complaintStatusLabel(c.status)}</span>
              </p>

              {open && (
                <div className="flex gap-3 pt-3">
                  <Button
                    className="bg-red-600 hover:bg-red-700"
                    disabled={busyId === c.id}
                    onClick={() => resolve(c, "refund")}
                  >
                    {tr("Duyệt hoàn tiền")}
                  </Button>
                  <Button
                    className="bg-green-600 hover:bg-green-700"
                    disabled={busyId === c.id}
                    onClick={() => resolve(c, "close")}
                  >
                    {tr("Đóng khiếu nại")}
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
