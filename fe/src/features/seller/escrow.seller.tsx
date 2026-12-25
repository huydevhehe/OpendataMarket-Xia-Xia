"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import LoadError from "@/components/LoadError";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { toast } from "sonner";

type EscrowStatus = "HOLDING" | "RELEASED" | "DISPUTED" | "REFUNDED" | "CANCELLED";

type EscrowDto = {
  escrow_id: string;
  amount: number;
  status: EscrowStatus;
  release_at: string;          // ISO string từ BE
  created_at: string;          // ISO string từ BE
  released_at: string | null;
  order_id: string;
  buyer?: { full_name: string | null } | null;
  dataset?: { title: string } | null;
};

export default function SellerEscrowPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const [items, setItems] = useState<EscrowDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  async function fetchData() {
    try {
      setLoading(true);
      setLoadError(null);
      const token = getToken();

      if (!token) {
        toast.error(tr("Bạn chưa đăng nhập"));
        return;
      }

      const res = await fetch(`${API_BASE}/escrow/seller`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const msg = (await res.json().catch(() => null))?.message || tr("Không thể tải danh sách escrow");
        throw new Error(msg);
      }

      const data = (await res.json()) as EscrowDto[] | { data: EscrowDto[] };

      const list = Array.isArray(data) ? data : Array.isArray((data as any).data) ? (data as any).data : [];
      setItems(list);
    } catch (err: any) {
      console.error("Error fetch escrow seller:", err);
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  const getStatusColor = (status: EscrowStatus) => {
    switch (status) {
      case "HOLDING":
        return "text-yellow-400";
      case "RELEASED":
        return "text-emerald-400";
      case "REFUNDED":
        return "text-sky-400";
      case "DISPUTED":
        return "text-red-400";
      case "CANCELLED":
        return "text-slate-400";
      default:
        return "text-slate-400";
    }
  };

  const getStatusText = (status: EscrowStatus) => {
    switch (status) {
      case "HOLDING":
        return tr("Đang giam tiền");
      case "RELEASED":
        return tr("Đã giải ngân cho bạn");
      case "REFUNDED":
        return tr("Đã hoàn tiền cho người mua");
      case "DISPUTED":
        return tr("Đang tranh chấp");
      case "CANCELLED":
        return tr("Đã hủy");
      default:
        return status;
    }
  };

  const formatDate = (value?: string | null) => {
    if (!value) return "---";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "---";
    try {
      return format(d, "HH:mm dd/MM/yyyy", { locale: vi });
    } catch {
      return value;
    }
  };

  return (
    <div className="min-h-screen text-white">
      <div className="relative z-10 max-w-5xl mx-auto px-4 py-8">
        <h2 className="text-2xl font-semibold">{tr("Tiền đang giam (Escrow)")}</h2>
        <p className="text-sm text-slate-400">
          {tr("Xem các đơn hàng đang được sàn giữ tiền hộ.")}
        </p>

        {loading && <p className="text-slate-400 mt-4">{tr("Đang tải...")}</p>}

        {!loading && !!loadError && <LoadError error={loadError} onRetry={fetchData} />}

        {!loading && !loadError && (!Array.isArray(items) || items.length === 0) && (
          <div className="mt-4 px-4 py-3 bg-slate-900/60 border border-slate-700 rounded-lg text-sm text-slate-400">
            {tr("Chưa có escrow nào.")}
          </div>
        )}

        {Array.isArray(items) && items.length > 0 && (
          <div className="mt-4 space-y-3">
            {items.map((e) => {
              const statusColor = getStatusColor(e.status);
              const statusText = getStatusText(e.status);

              const orderCode = e.order_id.substring(0, 8);

              return (
                <div
                  key={e.escrow_id}
                  className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4"
                >
                  {/* Trái: thông tin dataset & buyer */}
                  <div className="flex-1">
                    <p className="text-xs text-slate-400 mb-1">
                      {tr("Dataset")}
                    </p>
                    <p className="text-white font-medium">
                      {e.dataset?.title || tr("Dataset không tên")}
                    </p>

                    <div className="mt-1 text-xs text-slate-400 space-y-0.5">
                      <p>{tr("Người mua:")} {e.buyer?.full_name || tr("Không rõ")}</p>
                      <p>
                        {tr("Mã đơn:")}{" "}
                        <span className="text-slate-200 font-mono">
                          {orderCode}
                        </span>
                      </p>
                    </div>

                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-400">
                      <p>
                        <span className="text-slate-500">{tr("Tạo lúc:")} </span>
                        <span className="text-slate-200">
                          {formatDate(e.created_at)}
                        </span>
                      </p>
                      <p>
                        <span className="text-slate-500">{tr("Giải ngân dự kiến:")} </span>
                        <span className="text-slate-200">
                          {formatDate(e.release_at)}
                        </span>
                      </p>
                      <p>
                        <span className="text-slate-500">{tr("Trạng thái:")} </span>
                        <span className={statusColor}>{statusText}</span>
                      </p>
                    </div>

                    {e.released_at && (
                      <p className="mt-1 text-xs text-slate-400">
                        <span className="text-slate-500">{tr("Đã giải ngân lúc:")} </span>
                        <span className="text-slate-200">
                          {formatDate(e.released_at)}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Phải: số tiền */}
                  <div className="text-right min-w-[140px]">
                    <p className="text-xs text-slate-400 mb-1">{tr("Số tiền")}</p>
                    <p className="text-lg font-semibold text-emerald-400">
                      NT$ {e.amount.toLocaleString("zh-TW")} 元
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
