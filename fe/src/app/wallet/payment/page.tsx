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

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const amount = searchParams.get("amount") || "0";
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      toast.error("Vui lòng đăng nhập lại.");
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
      toast.success("Yêu cầu đã được gửi! Vui lòng chờ Admin duyệt.");
      router.push("/wallet");
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Gửi yêu cầu thất bại.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Đã sao chép: " + text);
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
          <ArrowLeft className="w-4 h-4 mr-2" /> Quay lại
        </Button>

        <Card className="bg-slate-900/80 border-slate-800 overflow-hidden">
          {/* Header mô phỏng App Taiwan Pay */}
          <div className="bg-emerald-600 p-4 text-center">
            <h2 className="text-lg font-bold flex items-center justify-center gap-2">
              <Smartphone className="w-5 h-5" /> Thanh toán Taiwan Pay (Mô phỏng)
            </h2>
          </div>

          <div className="p-6 space-y-6">
            {/* QR Code Section */}
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white p-4 rounded-xl shadow-2xl">
                {/* Dùng ảnh qr-code.png đã có trong public/upload/ */}
                <img
                  src="/upload/qr-code.png"
                  alt="Taiwan Pay QR Code"
                  className="w-64 h-64 object-contain"
                />
              </div>
              <p className="text-sm text-gray-300 font-medium">Quét mã để chuyển khoản</p>
            </div>

            {/* Thông tin chuyển khoản */}
            <div className="space-y-3 bg-slate-950/50 p-4 rounded-lg border border-slate-800">
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-400">Số tiền nạp:</span>
                <span className="text-xl font-bold text-emerald-400">
                  {Number(amount).toLocaleString("vi-VN")} VND
                </span>
              </div>
              <div className="h-px bg-slate-800" />
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-400">Số tài khoản:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-white">00311130107530</span>
                  <Copy
                    className="w-4 h-4 text-gray-500 cursor-pointer hover:text-white"
                    onClick={() => copyToClipboard("00311130107530")}
                  />
                </div>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-400">Chủ tài khoản:</span>
                <span className="text-white">HUY DEV (Taiwan Pay Demo)</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-400">Nội dung:</span>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-amber-400">NAP TIEN {amount}</span>
                  <Copy
                    className="w-4 h-4 text-gray-500 cursor-pointer hover:text-white"
                    onClick={() => copyToClipboard(`NAP TIEN ${amount}`)}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
              <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <p className="text-xs text-blue-100 leading-relaxed">
                Sau khi chuyển khoản thành công, vui lòng nhấn nút <b>"Xác nhận đã chuyển khoản"</b> bên dưới. 
                Hệ thống sẽ kiểm tra và cộng tiền vào ví của bạn trong vài phút.
              </p>
            </div>

            <Button
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-lg"
              onClick={handleConfirm}
              disabled={loading}
            >
              {loading ? "Đang gửi yêu cầu..." : "Xác nhận đã chuyển khoản"}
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
