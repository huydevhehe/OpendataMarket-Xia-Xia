"use client";

import { tr } from "@/lib/i18n";
import { getToken } from "@/lib/session";
import { API_BASE, assetUrl } from "@/lib/apiBase";
import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, Copy, Info, Smartphone } from "lucide-react";
import Navbar from "@/components/navBar";
import Background from "@/components/background";
import { useLanguage } from "@/context/LanguageContext";
import { apiError } from "@/lib/apiError";
import { copyText } from "@/lib/copyText";
import { useSubmitLock } from "@/hooks/useSubmitLock";


function PaymentContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const router = useRouter();
  const amount = searchParams.get("amount") || "0";
  const [loading, setLoading] = useState(false);
  const [hasQr, setHasQr] = useState(false);
  const [transferCode, setTransferCode] = useState<string | null>(null); // mã riêng của từng người, để admin biết ai chuyển
  const [codeError, setCodeError] = useState<string | null>(null);
  const lock = useSubmitLock();
  const qrUrl = assetUrl("/upload/qr-code.png");

  const loadTransferCode = async () => {
    const token = getToken();
    if (!token) return setCodeError(tr("Vui lòng đăng nhập."));
    setCodeError(null);
    try {
      const res = await axios.get<{ transfer_code: string }>(`${API_BASE}/wallet/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTransferCode(res.data.transfer_code);
    } catch (err) {
      setCodeError(apiError(err, tr("Không lấy được mã chuyển khoản, vui lòng thử lại.")));
    }
  };

  useEffect(() => {
    loadTransferCode();
    // Sàn chưa đặt ảnh QR thì chỉ hiện tài khoản ngân hàng, không để ảnh vỡ
    const probe = new Image();
    probe.onload = () => setHasQr(true);
    probe.src = qrUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConfirm = async () => {
    const token = getToken();
    if (!token) {
      toast.error(tr("Vui lòng đăng nhập."));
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
      return true;
    } catch (error: any) {
      toast.error(apiError(error, tr("Gửi thất bại.")));
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    if (await copyText(text)) toast.success(tr("Đã sao chép: {0}", text));
    else toast.error(tr("Trình duyệt không cho sao chép, vui lòng chọn và chép tay."));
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
            {hasQr && (
            <div className="flex flex-col items-center space-y-3">
              <div className="bg-white p-4 rounded-2xl shadow-2xl border-4 border-emerald-500/30">
                <img
                  src={qrUrl}
                  alt="Taiwan Pay QR Code"
                  className="w-56 h-56 object-contain"
                />
              </div>
              <p className="text-xs text-emerald-400 font-semibold tracking-wide">
                {t("wallet.scanQrNotice")}
              </p>
            </div>
            )}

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
                  {codeError ? (
                    <button type="button" onClick={loadTransferCode} className="text-right text-red-300 underline">
                      {codeError}
                    </button>
                  ) : (
                    <>
                      <span className="font-mono font-bold text-amber-400">{transferCode ?? "…"}</span>
                      <Copy
                        className="w-4 h-4 text-gray-400 cursor-pointer hover:text-white transition"
                        onClick={() => transferCode && copyToClipboard(transferCode)}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 bg-blue-500/10 border border-blue-500/20 rounded-xl">
              <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <p className="text-xs text-blue-100 leading-relaxed">
                {tr("Nhớ ghi đúng nội dung chuyển khoản ở trên: đây là mã riêng của bạn, admin dựa vào đó để cộng tiền đúng người. Chuyển xong thì bấm nút bên dưới, số dư sẽ được cộng sau khi admin đối chiếu.")}
              </p>
            </div>

            <Button
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base shadow-lg shadow-emerald-600/30 transition-all rounded-xl"
              onClick={() => lock(handleConfirm)}
              disabled={loading || !transferCode}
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
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">{tr("Đang tải...")}</div>}>
      <PaymentContent />
    </Suspense>
  );
}
