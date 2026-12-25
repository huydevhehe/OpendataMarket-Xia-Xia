"use client";

import { tr } from "@/lib/i18n";
import { getToken } from "@/lib/session";
import { apiError } from "@/lib/apiError";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState } from "react";
import axios from "axios";

import Background from "@/components/background";
import Footer from "@/components/footer";
import Navbar from "@/components/navBar";

import {
  Wallet2,
  ArrowUpRight,
  ArrowDownRight,
  Clock3,
  CheckCircle2,
  XCircle,
  Info,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import LoadError from "@/components/LoadError";
import { ledgerDescription } from "@/lib/ledgerDescription";
import { useLanguage } from "@/context/LanguageContext";

type WalletTxStatus = "PENDING" | "COMPLETED" | "FAILED";

type WalletTxType =
  | "DEPOSIT"
  | "PURCHASE"
  | "ESCROW_HOLD"
  | "ESCROW_RELEASE"
  | "WITHDRAW_REQ"
  | "WITHDRAW_DONE"
  | "ADJUST";

interface Wallet {
  wallet_id: string;
  user_id: string;
  balance: number;
  pending_balance: number;
  created_at: string;
  updated_at: string;
}

interface WalletTransaction {
  wallet_tx_id: string;
  wallet_id: string;
  type: WalletTxType;
  status: WalletTxStatus;
  amount: number;
  description?: string | null;
  ref_order_id?: string | null;
  payos_order_code?: string | null;
  bank_reference?: string | null;
  created_at: string;
}

interface WalletResponse {
  wallet: Wallet;
  transactions: WalletTransaction[];
}


export default function WalletPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<WalletResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState<string>("500");
  const [topupLoading, setTopupLoading] = useState(false);

    const fetchWallet = async () => {
      try {
        setLoading(true);
        setError(null);

        const token =
          getToken();

        if (!token) {
          setError(tr("Vui lòng đăng nhập."));
          setLoading(false);
          return;
        }

        const res = await axios.get<WalletResponse>(
          `${API_BASE}/wallet/me`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        setData(res.data);
      } catch (err) {
        console.error("FETCH WALLET ERROR:", err);
        setError(apiError(err, tr("Lỗi tải thông tin ví.")));
      } finally {
        setLoading(false);
      }
    };

  useEffect(() => {
    fetchWallet();
  }, []);

  const formatMoney = (v: number) =>
    `NT$ ${v.toLocaleString("zh-TW", { maximumFractionDigits: 0 })} 元`;

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString("zh-TW", {
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  // ==========================
  //      MANUAL TOPUP
  // ==========================
  const handleTopup = async () => {
    const token =
      getToken();

    if (!token) {
      toast.error(tr("Cần đăng nhập để nạp tiền."));
      return;
    }

    const value = Number(amount);
    if (!value || value < 100) {
      toast.error(t("wallet.topupMinNotice"));
      return;
    }

    // Chuyển sang trang thanh toán mô phỏng Taiwan Pay
    window.location.href = `/wallet/payment?amount=${value}`;
  };

  const getAmountColor = (tx: WalletTransaction) => {
    if (tx.status === "FAILED") return "text-gray-500 line-through"; // không tính vào số dư
    if (tx.amount > 0) return "text-emerald-400";
    if (tx.amount < 0) return "text-red-400";
    return "text-gray-300";
  };

  const getTypeLabel = (type: WalletTxType) => {
    return t(`wallet.types.${type}`) || type;
  };

  const getStatusBadge = (status: WalletTxStatus) => {
    switch (status) {
      case "COMPLETED":
        return (
          <Badge className="bg-emerald-600/80 text-white flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            {t("common.completed")}
          </Badge>
        );
      case "PENDING":
        return (
          <Badge className="bg-amber-500/80 text-white flex items-center gap-1">
            <Clock3 className="w-3 h-3" />
            {t("common.pending")}
          </Badge>
        );
      case "FAILED":
        return (
          <Badge className="bg-red-600/80 text-white flex items-center gap-1">
            <XCircle className="w-3 h-3" />
            {t("common.failed")}
          </Badge>
        );
      default:
        return null;
    }
  };

  const transactions = data?.transactions || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-white">
      <Background />
      <Navbar />

      <main className="relative z-10 max-w-5xl mx-auto px-4 pb-16 pt-28 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center">
            <Wallet2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold">{t("wallet.title")}</h1>
            <p className="text-sm text-gray-200">
              {t("wallet.subtitle")}
            </p>
          </div>
        </div>

        {/* THÔNG TIN VÍ */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="bg-slate-900/70 border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-200">{t("wallet.balance")}</span>
              <Wallet2 className="w-4 h-4 text-purple-400" />
            </div>
            {loading ? (
              <div className="h-10 flex items-center">
                <span className="text-gray-200 text-sm">
                  {t("nav.loading")}
                </span>
              </div>
            ) : error ? (
              <p className="text-sm text-red-400">{error}</p>
            ) : data ? (
              <>
                <p className="text-2xl font-bold text-white">
                  {formatMoney(data.wallet.balance)}
                </p>
                <p className="text-xs text-gray-200">
                  {t("wallet.pendingBalance")}:{" "}
                  <span className="font-medium text-amber-400">
                    {formatMoney(data.wallet.pending_balance)}
                  </span>
                </p>
                <p className="text-[11px] text-gray-200 flex items-center gap-1">
                  <Info className="w-3 h-3" />
                  {t("wallet.balanceDesc")}
                </p>
              </>
            ) : (
              <p className="text-sm text-gray-200">
                {t("wallet.noTransactions")}
              </p>
            )}
          </Card>

          {/* FORM NẠP TIỀN */}
          <Card className="bg-slate-900/70 border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-200">
                {t("wallet.topupTitle")}
              </span>
              <ArrowUpRight className="w-4 h-4 text-emerald-400" />
            </div>

            <div className="space-y-2">
              <label className="text-xs text-gray-300">
                {t("wallet.topupAmount")}
              </label>
              <Input
                type="number"
                min={100}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="bg-slate-950/60 border-slate-700 text-white placeholder:text-slate-500 focus-visible:ring-purple-500"
              />

              <p className="text-[11px] text-gray-200">
                {t("wallet.topupMinNotice")}
              </p>
            </div>

            <Button
              className="w-full mt-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:opacity-90"
              onClick={handleTopup}
              disabled={topupLoading}
            >
              {topupLoading ? (
                <span className="flex items-center gap-2 text-sm">
                  <Clock3 className="w-4 h-4 animate-spin" />
                  {t("nav.loading")}
                </span>
              ) : (
                t("wallet.proceedTopup")
              )}
            </Button>
          </Card>
        </div>

        {/* LỊCH SỬ VÍ */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t("wallet.historyTitle")}</h2>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-gray-200">
              {tr("Đang tải lịch sử ví...")}
            </div>
          ) : error ? (
            <LoadError error={{ error }} onRetry={fetchWallet} />
          ) : !data || transactions.length === 0 ? (
            <Card className="p-4 bg-slate-900/70 border-slate-800 text-sm text-gray-200">
              {tr("Chưa có giao dịch ví nào.")}
            </Card>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => (
                <Card
                  key={tx.wallet_tx_id}
                  className="p-4 bg-slate-900/70 border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center">
                      {tx.amount >= 0 ? (
                        <ArrowDownRight className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 text-red-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {getTypeLabel(tx.type)}
                      </p>
                      <p className="text-xs text-slate-300">
                        {ledgerDescription(tx.description)}
                      </p>
                      <p className="text-[11px] text-gray-500 flex items-center gap-1 mt-1">
                        <Clock3 className="w-3 h-3" />
                        {formatDateTime(tx.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <span
                      className={
                        "text-sm font-semibold " + getAmountColor(tx)
                      }
                    >
                      {tx.amount === 0
                        ? "—"
                        : `${tx.amount > 0 ? "+" : "−"}${formatMoney(Math.abs(tx.amount))}`}
                    </span>
                    {getStatusBadge(tx.status)}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
