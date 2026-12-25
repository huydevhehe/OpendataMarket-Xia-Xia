"use client";

import { escrowNote } from "@/lib/ledgerDescription";
import { apiError } from "@/lib/apiError";
import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import LoadError from "@/components/LoadError";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { toast } from "sonner";

type EscrowStatus =
  | "HOLDING"
  | "RELEASED"
  | "DISPUTED"
  | "REFUNDED"
  | "CANCELLED";

type EscrowDto = {
  escrow_id: string;
  order_id: string;
  amount: number;
  status: EscrowStatus;
  release_at: string; // ISO string
  created_at: string;
  released_at: string | null;
  release_note?: string | null;
  extend_note?: string | null;

  buyer: {
    full_name: string | null;
    email: string | null;
  };

  seller: {
    full_name: string | null;
    email: string | null;
  };

  dataset: {
    title: string;
  };
};

type ModalType = "release" | "refund" | "extend" | null;


// Lấy token admin giống các trang admin khác
const getAdminToken = () =>
  getToken();

export default function EscrowAdminPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const [items, setItems] = useState<EscrowDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [modalType, setModalType] = useState<ModalType>(null);
  const [selected, setSelected] = useState<EscrowDto | null>(null);
  const [note, setNote] = useState("");
  const [extraDays, setExtraDays] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // =================== FETCH LIST ===================

  const fetchData = async () => {
    try {
      setLoading(true);
      setLoadError(null);

      const token = getAdminToken();
      if (!token) {
        toast.error(tr("Bạn chưa đăng nhập admin."));
        setItems([]);
        return;
      }

      const res = await fetch(`${API_BASE}/escrow/admin`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        let msg = tr("Không thể tải danh sách escrow");
        try {
          const data = await res.json();
          msg = apiError(data, msg);
        } catch {
          // ignore
        }
        throw new Error(msg);
      }

      const data: EscrowDto[] = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error(err);
      setLoadError(err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // =================== HELPERS ===================

  const formatDateTime = (value: string | null) => {
    if (!value) return "—";
    try {
      return format(new Date(value), "HH:mm dd/MM/yyyy", { locale: vi });
    } catch {
      return value;
    }
  };

  const formatMoney = (amount: number) =>
    "NT$ " + amount.toLocaleString("zh-TW") + " 元";

  const statusBadge = (status: EscrowStatus) => {
    switch (status) {
      case "HOLDING":
        return (
          <span className="inline-flex items-center rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300">
            {tr("Đang giam tiền")}
          </span>
        );
      case "RELEASED":
        return (
          <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
            {tr("Đã giải ngân")}
          </span>
        );
      case "REFUNDED":
        return (
          <span className="inline-flex items-center rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300">
            {tr("Đã hoàn tiền")}
          </span>
        );
      case "DISPUTED":
        return (
          <span className="inline-flex items-center rounded-full bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-300">
            {tr("Khiếu nại")}
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center rounded-full bg-slate-500/20 px-3 py-1 text-xs font-semibold text-slate-300">
            {tr("Đã hủy")}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded-full bg-slate-500/20 px-3 py-1 text-xs font-semibold text-slate-200">
            {status}
          </span>
        );
    }
  };

  // Đơn đang khiếu nại vẫn phải xử lý được (giải ngân / hoàn tiền / gia hạn)
  const canOperate = (e: EscrowDto) => e.status === "HOLDING" || e.status === "DISPUTED";

  // =================== MODAL ===================

  const openModal = (type: ModalType, escrow: EscrowDto) => {
    setSelected(escrow);
    setModalType(type);
    setNote("");
    setExtraDays(1);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalType(null);
    setSelected(null);
    setNote("");
    setExtraDays(1);
  };

  const handleSubmit = async () => {
    if (!selected || !modalType) return;

    const token = getAdminToken();
    if (!token) {
      toast.error(tr("Bạn chưa đăng nhập admin."));
      return;
    }

    try {
      setSubmitting(true);

      let url = `${API_BASE}/escrow/${selected.escrow_id}/release`;
      const body: any = { note };

      if (modalType === "refund") {
        url = `${API_BASE}/escrow/${selected.escrow_id}/refund`;
      }

      if (modalType === "extend") {
        url = `${API_BASE}/escrow/${selected.escrow_id}/extend`;
        body.extraDays = extraDays;
      }

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        let msg = tr("Thao tác escrow không thành công");
        try {
          const data = await res.json();
          msg = apiError(data, msg);
        } catch {
          // ignore
        }
        throw new Error(msg);
      }

      if (modalType === "release") {
        toast.success(tr("Giải ngân cho seller thành công"));
      } else if (modalType === "refund") {
        toast.success(tr("Hoàn tiền cho buyer thành công"));
      } else {
        toast.success(tr("Gia hạn thời gian giam thành công"));
      }

      closeModal();
      fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(apiError(err, tr("Thao tác escrow không thành công")));
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    modalType === "release"
      ? tr("Giải ngân cho seller")
      : modalType === "refund"
      ? tr("Hoàn tiền cho buyer")
      : modalType === "extend"
      ? tr("Gia hạn thời gian giam")
      : "";

  const modalDescription =
    modalType === "release"
      ? tr("Chuyển toàn bộ số tiền đang giam cho seller. Sau khi giải ngân sẽ không thể hoàn tiền lại cho buyer.")
      : modalType === "refund"
      ? tr("Hoàn toàn bộ số tiền đang giam về ví của buyer. Sau khi hoàn tiền sẽ không thể giải ngân cho seller.")
      : modalType === "extend"
      ? tr("Gia hạn thêm thời gian giam tiền. Trong thời gian này admin vẫn có thể giải ngân hoặc hoàn tiền.")
      : "";

  // =================== RENDER ===================

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-white">
          {tr("Tiền đang giam (Escrow)")}
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          {tr("Admin giám sát tiền trung gian giữa buyer và seller, có thể giải ngân hoặc hoàn tiền, gia hạn thời gian giam.")}
        </p>
      </div>

      {loading && (
        <p className="text-sm text-slate-400">{tr("Đang tải danh sách escrow...")}</p>
      )}

      {!loading && !!loadError && <LoadError error={loadError} onRetry={fetchData} />}

      {!loading && !loadError && items.length === 0 && (
        <div className="rounded-lg border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm text-slate-300">
          {tr("Chưa có escrow nào.")}
        </div>
      )}

      <div className="space-y-4">
        {items.map((e) => (
          <div
            key={e.escrow_id}
            className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-slate-950/40 md:flex-row md:items-center md:justify-between"
          >
            {/* Left */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold uppercase tracking-wide text-emerald-300">
                  {e.dataset?.title || tr("Dataset")}
                </p>
                {statusBadge(e.status)}
              </div>

              <p className="text-xs text-slate-300">
                {tr("Buyer:")}{" "}
                <span className="font-medium">
                  {e.buyer.full_name || tr("Ẩn danh")}
                </span>{" "}
                <span className="text-slate-400">({e.buyer.email})</span>
              </p>
              <p className="text-xs text-slate-300">
                {tr("Seller:")}{" "}
                <span className="font-medium">
                  {e.seller.full_name || tr("Seller")}
                </span>{" "}
                <span className="text-slate-400">({e.seller.email})</span>
              </p>

              <p className="text-xs text-slate-400">
                {tr("Tạo lúc:")} {formatDateTime(e.created_at)} {tr("• Giải ngân dự kiến:")}{" "}
                {formatDateTime(e.release_at)}
              </p>

              {e.released_at && (
                <p className="text-xs text-slate-400">
                  {tr("Đã thực hiện lúc:")} {formatDateTime(e.released_at)}
                </p>
              )}

              {e.release_note && <p className="text-xs text-slate-400">{tr("Ghi chú xử lý:")} {escrowNote(e.release_note)}</p>}
              {e.extend_note && <p className="text-xs text-slate-400">{tr("Ghi chú gia hạn:")} {escrowNote(e.extend_note)}</p>}

              <p className="text-[11px] text-slate-500">
                {tr("Mã escrow:")} {e.escrow_id} {tr("• Mã đơn:")} {e.order_id}
              </p>
            </div>

            {/* Right */}
            <div className="flex flex-col items-end gap-3 md:min-w-[260px]">
              <p className="text-right text-lg font-semibold text-emerald-300">
                {formatMoney(e.amount)}
              </p>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  onClick={() => openModal("release", e)}
                  disabled={!canOperate(e)}
                  className="rounded-full bg-emerald-500/80 px-4 py-1.5 text-xs font-semibold text-slate-950 shadow hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-600/60 disabled:text-slate-300"
                >
                  {tr("Giải ngân")}
                </button>

                <button
                  onClick={() => openModal("refund", e)}
                  disabled={!canOperate(e)}
                  className="rounded-full bg-sky-500/80 px-4 py-1.5 text-xs font-semibold text-slate-950 shadow hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-600/60 disabled:text-slate-300"
                >
                  {tr("Hoàn tiền buyer")}
                </button>

                <button
                  onClick={() => openModal("extend", e)}
                  disabled={!canOperate(e)}
                  className="rounded-full bg-amber-500/80 px-4 py-1.5 text-xs font-semibold text-slate-950 shadow hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-600/60 disabled:text-slate-300"
                >
                  {tr("Gia hạn giam")}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {modalType && selected && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900/95 p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-white">{modalTitle}</h3>
            <p className="mt-1 text-xs text-slate-300">{modalDescription}</p>

            <div className="mt-4 space-y-2 rounded-xl bg-slate-900/80 p-3 text-xs text-slate-300">
              <p className="font-medium text-emerald-300">
                {selected.dataset?.title || tr("Dataset")}
              </p>
              <p>
                {tr("Số tiền:")}{" "}
                <span className="font-semibold text-emerald-300">
                  {formatMoney(selected.amount)}
                </span>
              </p>
              <p>
                {tr("Buyer:")}{" "}
                <span className="font-semibold">
                  {selected.buyer.full_name || tr("Ẩn danh")}
                </span>{" "}
                ({selected.buyer.email})
              </p>
              <p>
                {tr("Seller:")}{" "}
                <span className="font-semibold">
                  {selected.seller.full_name || tr("Seller")}
                </span>{" "}
                ({selected.seller.email})
              </p>
            </div>

            {modalType === "extend" && (
              <div className="mt-4 space-y-1">
                <label className="text-xs font-medium text-slate-200">
                  {tr("Số ngày muốn gia hạn thêm")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={extraDays}
                  onChange={(e) =>
                    setExtraDays(Math.min(30, Math.max(1, Math.floor(Number(e.target.value)) || 1)))
                  }
                  className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-slate-100 outline-none focus:border-emerald-400"
                />
                <p className="text-[11px] text-slate-400">
                  {tr("Hệ thống sẽ cộng thêm số ngày này vào ngày giải ngân dự kiến hiện tại.")}
                </p>
              </div>
            )}

            <div className="mt-4 space-y-1">
              <label className="text-xs font-medium text-slate-200">
                {tr("Ghi chú (tuỳ chọn, sẽ lưu vào log)")}
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-400"
                placeholder={tr("Ví dụ: Người mua xác nhận đã nhận được dataset...")}
              />
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="rounded-full border border-slate-600 px-4 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {tr("Hủy")}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="rounded-full bg-emerald-500 px-5 py-1.5 text-xs font-semibold text-slate-950 shadow hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? tr("Đang xử lý...") : tr("Xác nhận")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
