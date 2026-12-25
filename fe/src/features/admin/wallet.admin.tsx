"use client";

import { apiError } from "@/lib/apiError";
import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import LoadError from "@/components/LoadError";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Role = "buyer" | "seller" | "admin";

type WalletItem = {
  wallet_id: string;
  user_id: string;
  balance: number;
  pending_balance: number;
  created_at: string;
  updated_at: string;
  user: {
    user_id: string;
    full_name: string | null;
    email: string | null;
    role: Role;
  };
};

type AdjustMode = "add" | "sub";

export default function WalletAdminFeature() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const [items, setItems] = useState<WalletItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  // state cho popup
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<WalletItem | null>(null);
  const [adjustMode, setAdjustMode] = useState<AdjustMode>("add");
  const [amountInput, setAmountInput] = useState<string>("0");
  const [note, setNote] = useState<string>("");


  useEffect(() => {
    if (typeof window !== "undefined") {
      setToken(getToken());
    }
  }, []);

  const fetchWallets = async () => {
    if (!token) return;

    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`${API_BASE}/wallet`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || tr("Không thể tải danh sách ví"));
      }

      const data = (await res.json()) as WalletItem[];
      setItems(data);
    } catch (err: any) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchWallets();
  }, [token]);

  // mở popup
  const openAdjustDialog = (wallet: WalletItem, mode: AdjustMode) => {
    setSelectedWallet(wallet);
    setAdjustMode(mode);
    setAmountInput("0");
    setNote("");
    setDialogOpen(true);
  };

  // preview số dư sau khi cộng / trừ
  const previewBalance = useMemo(() => {
    if (!selectedWallet) return 0;
    const raw = Number(amountInput.replace(/[^0-9.-]/g, ""));
    if (!raw || raw <= 0) return selectedWallet.balance;

    const delta = adjustMode === "add" ? raw : -raw;
    return selectedWallet.balance + delta;
  }, [selectedWallet, adjustMode, amountInput]);

  const handleConfirmAdjust = async () => {
    if (!token || !selectedWallet) return;

    const raw = Number(amountInput.replace(/[^0-9.-]/g, ""));
    if (!raw || raw <= 0) {
      toast.error(tr("Số tiền phải > 0"));
      return;
    }

    const amountDelta = adjustMode === "add" ? raw : -raw;

    setActionId(selectedWallet.wallet_id);

    try {
      const res = await fetch(`${API_BASE}/wallet/admin/adjust`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({
          user_id: selectedWallet.user_id,
          amountDelta,
          reason: note || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || tr("Lỗi điều chỉnh số dư"));
      }

      const updated = (await res.json()) as WalletItem;

      const done = adjustMode === "add" ? tr("Đã cộng") : tr("Đã trừ");
      toast.success(
        tr("{0} NT$ {1} 元. Số dư mới: NT$ {2} 元.", done, raw.toLocaleString(), updated.balance.toLocaleString()),
      );

      setDialogOpen(false);
      setSelectedWallet(null);
      setAmountInput("0");
      setNote("");
      setActionId(null);

      // reload danh sách để đồng bộ
      fetchWallets();
    } catch (err: any) {
      toast.error(apiError(err, tr("Lỗi điều chỉnh số dư")));
      setActionId(null);
    }
  };

  const roleColor: Record<Role, string> = {
    buyer: "bg-sky-600",
    seller: "bg-emerald-600",
    admin: "bg-purple-600",
  };

  return (
    <>
      {/* HEADER + LIST */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{tr("Quản lý ví người dùng")}</h1>
            <p className="text-sm text-muted-foreground">
              {tr("Xem số dư ví và điều chỉnh thủ công (cộng / trừ tiền) cho từng tài khoản.")}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchWallets}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              tr("Tải lại")
            )}
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        ) : loadError ? (
          <LoadError error={loadError} onRetry={fetchWallets} />
        ) : items.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            {tr("Chưa có ví nào trong hệ thống.")}
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((w) => (
              <Card
                key={w.wallet_id}
                className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 hover:shadow-lg transition-shadow"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      {w.user.full_name || tr("Không rõ tên")}
                    </span>
                    <Badge className={roleColor[w.user.role]}>
                      {w.user.role}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {w.user.email} •{" "}
                    <span className="font-mono">{w.user.user_id}</span>
                  </p>
                  <p className="text-sm">
                    {tr("Số dư:")}{" "}
                    <span className="font-semibold text-emerald-400">
                      NT$ {w.balance.toLocaleString()} 元
                    </span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {tr("Tiền treo:")}{" "}
                    <span className="font-semibold">
                      NT$ {w.pending_balance.toLocaleString()} 元
                    </span>
                  </p>
                </div>

                <div className="flex gap-2 justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openAdjustDialog(w, "add")}
                    disabled={actionId === w.wallet_id}
                  >
                    {tr("Cộng tiền")}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => openAdjustDialog(w, "sub")}
                    disabled={actionId === w.wallet_id}
                  >
                    {tr("Trừ tiền")}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* POPUP ĐIỀU CHỈNH SỐ DƯ */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {adjustMode === "add" ? tr("Cộng tiền ví (NT$)") : tr("Trừ tiền ví (NT$)")}
            </DialogTitle>
            <DialogDescription>
              {selectedWallet
                ? tr("Tài khoản: {0}", selectedWallet.user.full_name ||
                    selectedWallet.user.email ||
                    selectedWallet.user.user_id)
                : ""}
            </DialogDescription>
          </DialogHeader>

          {selectedWallet && (
            <div className="space-y-4">
              <div className="text-sm">
                <p>
                  {tr("Số dư hiện tại:")}{" "}
                  <span className="font-semibold text-emerald-400">
                    NT$ {selectedWallet.balance.toLocaleString()} 元
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {tr("Tiền đang treo: NT$")} {selectedWallet.pending_balance.toLocaleString()} 元
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">
                  {tr("Số tiền cần")} {adjustMode === "add" ? tr("cộng") : tr("trừ")} (NT$)
                </Label>
                <Input
                  id="amount"
                  type="number"
                  min={0}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder={tr("Nhập số tiền NT$...")}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="note">{tr("Ghi chú (tuỳ chọn)")}</Label>
                <Input
                  id="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={tr("Ví dụ: cộng tiền khuyến mãi, trừ do hoàn tiền...")}
                />
              </div>

              <div className="text-xs text-muted-foreground">
                {tr("Dự kiến số dư mới:")}{" "}
                <span className="font-semibold text-white">
                  NT$ {previewBalance.toLocaleString()} 元
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              type="button"
            >
              {tr("Hủy")}
            </Button>
            <Button
              onClick={handleConfirmAdjust}
              disabled={!selectedWallet || actionId === selectedWallet?.wallet_id}
            >
              {actionId === selectedWallet?.wallet_id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : adjustMode === "add" ? (
                tr("Xác nhận cộng tiền")
              ) : (
                tr("Xác nhận trừ tiền")
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
