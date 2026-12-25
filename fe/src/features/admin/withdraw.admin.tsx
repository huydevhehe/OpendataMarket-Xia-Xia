"use client";

import { apiError } from "@/lib/apiError";
import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import LoadError from "@/components/LoadError";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

type WithdrawStatus = "PENDING" | "APPROVED" | "REJECTED";

type WithdrawRequest = {
  withdraw_id: string;
  user_id: string;
  amount: number;
  status: WithdrawStatus;
  created_at: string;
  processed_at: string | null;
  note: string | null;
  user?: {
    user_id: string;
    full_name: string | null;
    email: string | null;
    role: string;
    bank_name?: string | null;
    bank_account?: string | null;
    bank_user_name?: string | null;
  };
  admin?: {
    user_id: string;
    full_name: string | null;
    email: string | null;
  };
};

const STATUS_TEXT: Record<WithdrawStatus, string> = { PENDING: "Đang chờ duyệt", APPROVED: "Đã thanh toán", REJECTED: "Bị từ chối" };

export default function WithdrawAdminFeature() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const [items, setItems] = useState<WithdrawRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);


  useEffect(() => {
    if (typeof window !== "undefined") {
      setToken(getToken());
    }
  }, []);

  const fetchData = async () => {
    if (!token) return;

    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`${API_BASE}/withdraw/admin`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || tr("Không thể tải danh sách rút tiền"));
      }

      const data = (await res.json()) as WithdrawRequest[];
      setItems(data);
    } catch (error: any) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchData();
  }, [token]);

  const postAction = async (path: string, body: any) => {
    if (!token) return;
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || tr("Lỗi thao tác rút tiền"));
    }
    return res.json().catch(() => ({}));
  };

  const handleApprove = async (id: string) => {
    if (!confirm(tr("Xác nhận ĐÃ chuyển khoản và duyệt yêu cầu rút tiền này?"))) return;
    setActionId(id);
    try {
      await postAction("/withdraw/admin/approve", { withdraw_id: id });
      toast.success(tr("Đã duyệt rút tiền"));
      fetchData();
    } catch (error: any) {
      toast.error(apiError(error, tr("Lỗi duyệt rút tiền")));
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (id: string) => {
    const input = prompt(tr("Lý do từ chối (có thể bỏ trống):"));
    if (input === null) return; // bấm Cancel thì không làm gì
    const note = input.trim() || undefined;
    setActionId(id);
    try {
      await postAction("/withdraw/admin/reject", { withdraw_id: id, note });
      toast.success(tr("Đã từ chối yêu cầu rút"));
      fetchData();
    } catch (error: any) {
      toast.error(apiError(error, tr("Lỗi từ chối rút tiền")));
    } finally {
      setActionId(null);
    }
  };

  const statusStyle: Record<WithdrawStatus, string> = {
    PENDING: "bg-amber-500",
    APPROVED: "bg-emerald-600",
    REJECTED: "bg-rose-600",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{tr("Quản lý rút tiền")}</h1>
          <p className="text-sm text-muted-foreground">
            {tr("Admin duyệt hoặc từ chối các yêu cầu rút tiền của seller.")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchData}
          disabled={loading}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : tr("Tải lại")}
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      ) : loadError ? (
        <LoadError error={loadError} onRetry={fetchData} />
      ) : items.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          {tr("Chưa có yêu cầu rút tiền nào.")}
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((w) => (
            <Card
              key={w.withdraw_id}
              className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 hover:shadow-lg transition-shadow"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">
                    {w.user?.full_name || tr("Không rõ tên")}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({w.user?.email || tr("Không có email")})
                    </span>
                  </span>
                  <Badge className={statusStyle[w.status]}>
                    {tr(STATUS_TEXT[w.status])}
                  </Badge>
                </div>
                <p className="text-sm">
                  {tr("Số tiền:")}{" "}
                  <span className="font-semibold">
                    NT$ {w.amount.toLocaleString()} 元
                  </span>
                </p>
                <p className="text-sm">
                  {tr("Ngân hàng:")} {w.user?.bank_name || "—"} {tr("· STK:")}{" "}
                  <span className="font-mono font-semibold">{w.user?.bank_account || "—"}</span> {tr("· Chủ TK:")}{" "}
                  {w.user?.bank_user_name || "—"}
                </p>
                {w.note && (
                  <p className="text-xs text-muted-foreground">
                    {tr("Ghi chú:")} {w.note}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {tr("Tạo lúc:")} {new Date(w.created_at).toLocaleString(dateLocale())}
                </p>
                {w.processed_at && (
                  <p className="text-xs text-muted-foreground">
                    {tr("Xử lý lúc:")}{" "}
                    {new Date(w.processed_at).toLocaleString(dateLocale())}
                  </p>
                )}
              </div>

              <div className="flex gap-2 justify-end">
                {w.status === "PENDING" && (
                  <>
                    <Button
                      size="sm"
                      onClick={() => handleApprove(w.withdraw_id)}
                      disabled={actionId === w.withdraw_id}
                    >
                      {actionId === w.withdraw_id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        tr("Duyệt")
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleReject(w.withdraw_id)}
                      disabled={actionId === w.withdraw_id}
                    >
                      {actionId === w.withdraw_id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        tr("Từ chối")
                      )}
                    </Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
