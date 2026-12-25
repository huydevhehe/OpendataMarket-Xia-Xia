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
import { apiError } from "@/lib/apiError";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface Complaint {
  id: string;
  order_id: string;
  seller_id: string;
  buyer_id: string;
  reason: string;
  phone: string;
  seller_action?: "COMPENSATED" | "REQUEST_REFUND" | null;
  status: "PENDING" | "SELLER_COMPENSATED" | "SELLER_REFUND" | "ADMIN_REFUNDED" | "ADMIN_CLOSED";
  buyer?: { full_name: string };
  created_at: string;
}

const STATUS_COLOR: Record<Complaint["status"], string> = {
  PENDING: "text-yellow-300",
  SELLER_COMPENSATED: "text-green-400",
  SELLER_REFUND: "text-red-400",
  ADMIN_REFUNDED: "text-blue-300",
  ADMIN_CLOSED: "text-gray-300",
};

export default function SellerComplaintPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const [token, setToken] = useState("");
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Lấy token
  useEffect(() => {
    const t = getToken();
    if (t) setToken(t);
  }, []);

  // Load complaint
    const fetchComplaints = async () => {
      try {
        setLoadError(null);
        const res = await axios.get(`${API_BASE}/api/complaints/seller`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        setComplaints(res.data as Complaint[]);
      } catch (err) {
        console.error("Lỗi khi tải khiếu nại:", err);
        setLoadError(err);
      } finally {
        setLoading(false);
      }
    };

  useEffect(() => {
    if (token) fetchComplaints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Seller xử lý
  const handleSellerAction = async (id: string, action: "COMPENSATED" | "REQUEST_REFUND") => {
    try {
      await axios.patch(
        `${API_BASE}/api/complaints/${id}/seller`,
        { action },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // update UI
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, seller_action: action, status: action === "COMPENSATED" ? "SELLER_COMPENSATED" : "SELLER_REFUND" }
            : c
        )
      );

      Swal.fire({
        icon: "success",
        title: tr("Cập nhật thành công!"),
        text: action === "COMPENSATED" ? tr("Bạn đã chọn: Đã xử lý") : tr("Bạn đã chọn: Hoàn tiền"),
        confirmButtonColor: "#3085d6",
      });
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error",
        title: tr("Lỗi!"),
        text: apiError(err, tr("Không thể cập nhật trạng thái.")),
      });
    }
  };

  if (loading)
    return <p className="text-center text-gray-400 mt-10">{tr("Đang tải khiếu nại...")}</p>;

  if (loadError) return <LoadError error={loadError} onRetry={fetchComplaints} />;

  if (complaints.length === 0)
    return <p className="text-center text-gray-400 mt-10">{tr("Không có khiếu nại nào.")}</p>;

  return (
    <div className="space-y-4 mt-4">
      <h1 className="text-2xl font-bold text-cyan-400">{tr("📛 Khiếu nại")}</h1>

      {complaints.map((c) => (
        <Card key={c.id} className="bg-gray-900/60 border border-gray-700">
          <CardHeader>
            <CardTitle className="text-white">
              {tr("Khiếu nại đơn hàng:")}{" "}
              <span className="text-cyan-300 font-mono">{c.order_id}</span>
            </CardTitle>
          </CardHeader>

          <CardContent className="text-gray-300 space-y-2">
            <p>📄 <span className="font-semibold">{tr("Lý do:")}</span> {c.reason}</p>
            <p>📱 <span className="font-semibold">{tr("Số điện thoại người mua:")}</span> {c.phone}</p>
            <p>👤 <span className="font-semibold">{tr("Tên người mua:")}</span> {c.buyer?.full_name || tr("Không rõ")}</p>


            {/* NEW: Trạng thái */}
            <p className="mt-2 text-sm">
              <span className="font-semibold text-gray-300">{tr("Trạng thái:")} </span>
              <span className={STATUS_COLOR[c.status]}>
                {c.status === "PENDING" ? tr("Chờ bạn xử lý") : complaintStatusLabel(c.status)}
              </span>
            </p>

            <p className="text-yellow-400 text-sm mt-3">
              {tr("Tiền của đơn này đang được tạm giữ cho tới khi khiếu nại được xử lý. Vui lòng liên hệ người mua để thỏa thuận trước khi chọn.")}
            </p>

            {/* Nếu chưa xử lý thì hiện 2 nút */}
            {c.status === "PENDING" && (
              <div className="flex gap-3 pt-3">
                <Button
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => handleSellerAction(c.id, "COMPENSATED")}
                >
                  {tr("Đã xử lý")}
                </Button>

                <Button
                  className="bg-red-600 hover:bg-red-700"
                  onClick={() => handleSellerAction(c.id, "REQUEST_REFUND")}
                >
                  {tr("Hoàn tiền")}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
