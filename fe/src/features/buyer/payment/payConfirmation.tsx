"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { getToken } from "@/lib/session";
import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDatasetById } from "@/hooks/dataset/useDataset";
import { useCreateOrder } from "@/hooks/order/useOrder";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { generateBankRef } from "@/lib/generateBankRef";
import { PaymentMethod } from "@/types";
import { toast } from "sonner";
import { apiError } from "@/lib/apiError";
import { useSubmitLock } from "@/hooks/useSubmitLock";

export default function PaymentConfirmationPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const searchParams = useSearchParams();
  const router = useRouter();
  const datasetId = searchParams.get("dataset_id") as string;

  const { data: dataset, isLoading, isError } = useDatasetById(datasetId);

  // token
  const [token, setToken] = useState<string>("");

  useEffect(() => {
    const stored = getToken();
    if (stored) setToken(stored);
  }, []);

  const createOrder = useCreateOrder(token);
  const lock = useSubmitLock();

  if (isLoading)
    return <p className="text-center mt-10 text-white">{tr("Đang tải dữ liệu...")}</p>;
  if (isError || !dataset)
    return <p className="text-center mt-10 text-red-400">{tr("Không tìm thấy dataset.")}</p>;

  const currentDataset = dataset;

  const amount = currentDataset.price_vnd || 0;

  // click confirm
  const handleConfirm = async () => {
    if (!token) {
      toast.error(tr("Bạn cần đăng nhập để tiếp tục"));
      router.push("/login");
      return;
    }

    try {
      const bankRef = generateBankRef();

      await createOrder.mutateAsync({
        dataset_id: currentDataset.dataset_id,
        payment_method: PaymentMethod.VND,
        total_amount: amount,
        bank_ref: bankRef,
      });

      toast.success(tr("Đã thanh toán bằng ví thành công!"));
      router.push(
        `/dataset/payment-confirmation/waiting?ref=${bankRef}`
      );
      return true; // giữ khoá nút tới khi chuyển trang
    } catch (err: any) {
      console.log(err);
      toast.error(apiError(err, tr("Lỗi tạo đơn hàng, vui lòng thử lại")));
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-16 min-h-screen flex items-center justify-center px-4">
      <Card className="shadow-2xl rounded-2xl overflow-hidden bg-gray-800/90 border border-gray-700 backdrop-blur-md w-full">

        {/* Header */}
        <CardHeader className="border-b border-gray-700/50 p-6 text-center bg-gray-900/50">
          <CardTitle className="text-3xl font-extrabold text-white tracking-wide">
            {tr("重要購買須知 (重要注意事項)")}
          </CardTitle>
          <p className="text-gray-400 text-sm mt-2">
            {tr("付款前請詳閱以下數位商品交易條款。")}
          </p>
        </CardHeader>

        {/* Content */}
        <CardContent className="space-y-6 p-8 text-gray-300 leading-relaxed">

          <h2 className="text-xl text-white font-semibold">{tr("1. 資料集購買條款")}</h2>
          <ul className="list-disc pl-6 space-y-2 text-sm">
            <li>{tr("您同意資料集屬於數位內容商品，購買後若無重大瑕疵恕不隨意退貨。")}</li>
            <li>{tr("系統設有 3 天託管代管機制 (Escrow)，賣家需於託管期過後方能提領營收。")}</li>
            <li>{tr("請務必在購買前確認資料集名稱、規格、樣本資料與賣家評價。")}</li>
            <li>{tr("若遇欺詐、格式損毀或資料不符，您可於代管期間內向管理員提出申訴。")}</li>
          </ul>

          <h2 className="text-xl text-white font-semibold pt-4">{tr("2. 付款注意事項")}</h2>
          <ul className="list-disc pl-6 space-y-2 text-sm">
            <li>{tr("點擊「同意條款並付款」後，系統將為您建立交易訂單。")}</li>
            <li>{tr("您可以透過錢包餘額直接支付，或使用台灣 Pay / 跨行轉帳儲值錢包完成交易。")}</li>
            <li>{tr("完成交易後，系統將自動授權您的帳號立即下載資料集檔案。")}</li>
          </ul>

          <h2 className="text-xl text-white font-semibold pt-4">{tr("您正在購買的資料集")}</h2>
          <div className="bg-gray-900/40 p-4 rounded-lg border border-gray-700 flex justify-between items-center">
            <div>
              <p className="font-bold text-white text-lg">{currentDataset.title}</p>
              <p className="text-xs text-gray-400">
                ID: {currentDataset.dataset_id}
              </p>
            </div>
            <p className="text-2xl font-bold text-emerald-400">
              NT$ {amount.toLocaleString("zh-TW")} 元
            </p>
          </div>

          <div className="pt-6">
            <Button
              onClick={() => lock(handleConfirm)}
              disabled={createOrder.isPending || createOrder.isSuccess}
              className="w-full py-4 bg-gradient-to-r from-purple-600 to-blue-600 hover:opacity-90 rounded-full text-white font-bold text-lg transition-all duration-300 shadow-xl"
            >
              {createOrder.isPending ? tr("處理中 (Processing)...") : tr("我同意上述條款，立即建立訂單")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
