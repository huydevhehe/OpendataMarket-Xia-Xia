"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, Suspense } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, Copy, Info, Smartphone } from "lucide-react";
import Navbar from "@/components/navBar";
import Background from "@/components/background";
import { useLanguage } from "@/context/LanguageContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

function PaymentContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const router = useRouter();
  const amount = searchParams.get("amount") || "0";
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      toast.error("請先登入 / Vui lòng đăng nhập.");
      return;
    }

    try {
      setLoading(true);
      await axios.post(
        `${API_BASE}/deposit/request`,
        { amount: Number(amount) },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      toast.success(t("wallet.waitingAdminApprove"));
      router.push("/wallet");
    } catch (error: any) {
      toast.error(error.response?.data?.error || "發送失敗，請稍後再試 / Gửi thất bại.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("已複製 / Đã sao chép: " + text);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white relative">
      <Background />
      <Navbar />

      <main className="relative z-10 max-w-2xl mx-auto px-4 pt-28 pb-16">
        <Button
          variant="ghost"
          className="mb-6 text-gray-300 hover:text-white"
          onClick={() => router.back()}
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> {t("common.back")}
        </Button>

        <Card className="bg-slate-900/80 border-slate-800 overflow-hidden shadow-2xl">
          {/* Header 台灣Pay */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-4 text-center">
            <h2 className="text-lg font-bold flex items-center justify-center gap-2">
              <Smartphone className="w-5 h-5" /> {t("wallet.taiwanPayTitle")}
            </h2>
          </div>

          <div className="p-6 space-y-6">
            {/* QR Code Section */}
            <div className="flex flex-col items-center space-y-3">
              <div className="bg-white p-4 rounded-2xl shadow-2xl border-4 border-emerald-500/30">
                <img
                  src="/upload/qr-code.png"
                  alt="Taiwan Pay QR Code"
                  className="w-56 h-56 object-contain"
                />
              </div>
              <p className="text-xs text-emerald-400 font-semibold tracking-wide">
                {t("wallet.scanQrNotice")}
              </p>
            </div>

            {/* Thông tin chuyển khoản ngân hàng Đài Loan */}
            <div className="space-y-3 bg-slate-950/70 p-5 rounded-xl border border-slate-800 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-gray-400">{t("wallet.topupAmount")}:</span>
                <span className="text-xl font-bold text-emerald-400">
                  NT$ {Number(amount).toLocaleString("zh-TW")} 元
                </span>
              </div>

              <div className="h-px bg-slate-800" />

              <div className="flex justify-between items-center">
                <span className="text-gray-400">{t("wallet.bankName")}:</span>
                <span className="font-semibold text-white">004 臺灣銀行 (Bank of Taiwan)</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-gray-400">{t("wallet.accountNumber")}:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-emerald-300 font-bold text-base">004-003-111301075</span>
                  <Copy
                    className="w-4 h-4 text-gray-400 cursor-pointer hover:text-white transition"
                    onClick={() => copyToClipboard("004003111301075")}
                  />
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-gray-400">{t("wallet.accountName")}:</span>
                <span className="text-white font-medium">台灣資料市集專戶 (OpenDataMarket TW)</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-gray-400">{t("wallet.transferNote")}:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-amber-400">ODM{amount}</span>
                  <Copy
                    className="w-4 h-4 text-gray-400 cursor-pointer hover:text-white transition"
                    onClick={() => copyToClipboard(`ODM${amount}`)}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 bg-blue-500/10 border border-blue-500/20 rounded-xl">
              <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <p className="text-xs text-blue-100 leading-relaxed">
                轉帳完成後，請點擊下方 <b>"確認已完成轉帳"</b> 按鈕。系統與管理員核對帳目後，款項將立即計入您的錢包餘額。
              </p>
            </div>

            <Button
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base shadow-lg shadow-emerald-600/30 transition-all rounded-xl"
              onClick={handleConfirm}
              disabled={loading}
            >
              {loading ? t("nav.loading") : t("wallet.confirmTransferDone")}
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">Đang tải...</div>}>
      <PaymentContent />
    </Suspense>
  );
}
