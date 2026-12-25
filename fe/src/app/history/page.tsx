"use client";

import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";

import Background from "@/components/background";
import Footer from "@/components/footer";
import Navbar from "@/components/navBar";
import {
  ShoppingCart,
  CheckCircle2,
  Clock3,
  Download,
  CreditCard,
  CalendarDays,
  Hash,
} from "lucide-react";
import Swal from "sweetalert2";
import { apiError } from "@/lib/apiError";
import LoadError from "@/components/LoadError";
import { complaintStatusLabel, orderStatusLabel, paymentMethodLabel } from "@/lib/labels";
import { startDownload } from "@/lib/startDownload";
import { useSubmitLock } from "@/hooks/useSubmitLock";

type OrderStatus = "pending" | "completed" | "cancelled" | string;

interface Dataset {
  title?: string | null;
  file_url?: string | null;
  dataset_id?: string | null;
}

interface OrderItem {
  order_id: string;
  total_amount: number;
  payment_method: string;
  status: OrderStatus;
  created_at: string;
  dataset?: Dataset;
  seller_id?: string;
    // thêm dòng này
  complaint?: {
    status: string;
    seller_action?: string | null;
  } | null;
}

export default function HistoryPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const router = useRouter();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const lock = useSubmitLock();

  // ==========================
  // STATE KHIẾU NẠI
  // ==========================
  const [openComplaint, setOpenComplaint] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [reason, setReason] = useState("");
  const [phone, setPhone] = useState("");

    const fetchOrders = async () => {
      try {
        setLoading(true);
        setError(null);
        setLoadError(null);

        const token =
          getToken();

        if (!token) {
          setError(tr("Bạn cần đăng nhập để xem lịch sử giao dịch."));
          setLoading(false);
          return;
        }

        const res = await axios.get<OrderItem[]>(`${API_BASE}/order`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data: OrderItem[] = res.data || [];
        setOrders(data);
      } catch (err) {
        console.error("FETCH ORDERS ERROR:", err);
        setLoadError(err);
      } finally {
        setLoading(false);
      }
    };

  useEffect(() => {
    fetchOrders();
  }, []);

  // Gửi khiếu nại
  const handleSendComplaint = async () => {
    if (!selectedOrder) return;

    if (!reason || !phone) {
      alert(tr("Vui lòng nhập đầy đủ lý do và số điện thoại."));
      return;
    }

    try {
      const token = getToken();

      const res = await axios.post(
        `${API_BASE}/api/complaints`,
        {
          order_id: selectedOrder.order_id,
          reason,
          phone,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      Swal.fire({
  title: tr("Gửi khiếu nại thành công!"),
  text: tr("Người bán và admin sẽ xem xét khiếu nại của bạn."),
  icon: "success",
  confirmButtonText: "OK"
});

      setOrders((prev) =>
        prev.map((o) =>
          o.order_id === selectedOrder.order_id ? { ...o, complaint: { status: "PENDING" } } : o
        )
      );
      setOpenComplaint(false);
      setReason("");
      setPhone("");
    } catch (err: any) {
      console.error(err);
      Swal.fire({
  title: tr("Lỗi!"),
  text: apiError(err, tr("Gửi khiếu nại thất bại.")),
  icon: "error",
  confirmButtonText: tr("Đóng")
});

    }
  };

  const formatMoney = (v: number) =>
    `NT$ ${v.toLocaleString("zh-TW", { maximumFractionDigits: 0 })} 元`;

  const formatDateTime = (iso: string) =>
    iso ? new Date(iso).toLocaleString(dateLocale()) : "";

  return (
    <div className="min-h-screen bg-[#020617] text-white overflow-x-hidden">
      <Background />
      <Navbar />

      <main className="relative z-10 max-w-4xl mx-auto pt-28 pb-20 px-4">
        <div className="flex items-center gap-3 mb-8">
          <ShoppingCart className="w-7 h-7 text-teal-300" />
          <h1 className="text-3xl md:text-4xl font-bold text-teal-300">
            {tr("Lịch sử giao dịch")}
          </h1>
        </div>

        {loading && (
          <div className="text-center text-gray-300 py-8">
            {tr("Đang tải dữ liệu...")}
          </div>
        )}

        {!loading && error && (
          <div className="text-center text-red-400 py-8">{error}</div>
        )}

        {!loading && !!loadError && <LoadError error={loadError} onRetry={fetchOrders} />}

        {!loading && !error && !loadError && orders.length === 0 && (
          <div className="text-center text-gray-300 py-8">
            {tr("Bạn chưa có giao dịch nào.")}
          </div>
        )}

        <div className="space-y-6">
          {orders.map((order) => (
            <div
              key={order.order_id}
              className="rounded-2xl bg-slate-900/70 border border-teal-500/25 p-5 md:p-6 shadow-lg shadow-teal-500/20"
            >
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-teal-400/80">
                    {tr("Dataset")}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-teal-200">
                    {order.dataset?.title || tr("Dataset không tên")}
                  </h2>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold
                     ${
                    order.status === "completed"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : order.status === "cancelled" || order.status === "refunded"
                      ? "bg-red-500/20 text-red-300 border border-red-500/40"
                      : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  }`}
                >
                  {orderStatusLabel(order.status)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-8 text-sm text-gray-200">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 flex items-center justify-center rounded-full bg-yellow-500/15 text-yellow-300">
                    💰
                  </span>
                  <span>
                    <span className="font-medium">{tr("Tổng tiền:")}</span>{" "}
                    {formatMoney(order.total_amount)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-sky-300" />
                  <span>
                    <span className="font-medium">{tr("Ngày đặt:")}</span>{" "}
                    {formatDateTime(order.created_at)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-purple-300" />
                  <span>
                    <span className="font-medium">{tr("Thanh toán:")}</span>{" "}
                    {paymentMethodLabel(order.payment_method)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Hash className="w-4 h-4 text-pink-300" />
                  <span>
                    <span className="font-medium">{tr("Mã đơn hàng:")}</span>{" "}
                    {order.order_id}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
{/* Trạng thái khiếu nại */}
{order.complaint && (
  <span className="inline-flex items-center gap-2 text-red-300 text-sm mb-2">
    {tr("⚠ Khiếu nại:")} {complaintStatusLabel(order.complaint.status)}
  </span>
)}

                {/* Trạng thái */}
                {order.status === "completed" ? (
                  <span className="inline-flex items-center gap-2 text-emerald-400 text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    {tr("Thanh toán thành công!")}
                  </span>
                ) : order.status === "refunded" ? (
                  <span className="inline-flex items-center gap-2 text-sky-300 text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    {tr("Đã hoàn tiền về ví của bạn.")}
                  </span>
                ) : order.status === "cancelled" ? (
                  <span className="inline-flex items-center gap-2 text-red-300 text-sm">
                    <Clock3 className="w-4 h-4" />
                    {tr("Đơn hàng đã bị hủy.")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-amber-300 text-sm">
                    <Clock3 className="w-4 h-4" />
                    {tr("Đơn hàng đang xử lý...")}
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-3">

                 {/* Nút tải dataset */}
{order.status === "completed" && order.dataset?.dataset_id && (
  <button
    onClick={() => startDownload(order.dataset!.dataset_id!)}
    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-sm font-semibold shadow-md shadow-sky-500/30 transition-colors"
  >
    <Download className="w-4 h-4" />
    {tr("Tải dataset")}
  </button>
)}


                  {/* Nút đánh giá dataset */}
                  {order.status === "completed" &&
                    order.dataset &&
                    order.dataset.dataset_id && (
                      <button
                        onClick={() =>
                          router.push(
                            `/dataset/${order.dataset!.dataset_id}?review=1&order_id=${order.order_id}`
                          )
                        }
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-semibold shadow-md shadow-yellow-500/30 transition-colors"
                      >
                        {tr("⭐ Đánh giá dataset")}
                      </button>
                    )}

                  {/* =======================
                      Nút KHIẾU NẠI
                  ======================== */}
                  {order.status === "completed" && !order.complaint && (
                  <button
                    onClick={() => {
                      setSelectedOrder(order);
                      setOpenComplaint(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white text-sm font-semibold shadow-md shadow-red-500/30 transition-colors"
                  >
                    {tr("⚠ Khiếu nại")}
                  </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      <Footer />

      {/* ===========================
            POPUP KHIẾU NẠI
      ============================ */}
      {openComplaint && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[420px] max-w-[92vw] text-black">

            <h2 className="text-xl font-bold mb-4 text-red-600">
              {tr("Gửi khiếu nại đơn hàng")}
            </h2>

            <p className="text-sm text-gray-600 mb-2">
              {tr("Đơn hàng:")} {selectedOrder?.order_id}
            </p>

            <div className="mb-3">
              <label className="font-medium">{tr("Lý do khiếu nại")}</label>
              <textarea
                className="w-full border rounded p-2 mt-1"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className="mb-4">
              <label className="font-medium">{tr("Số điện thoại")}</label>
              <input
                className="w-full border rounded p-2 mt-1"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setOpenComplaint(false)}
                className="px-4 py-2 rounded-lg bg-gray-300 hover:bg-gray-200 text-black"
              >
                {tr("Hủy")}
              </button>

              <button
                onClick={() => lock(handleSendComplaint)}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white"
              >
                {tr("Gửi khiếu nại")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
