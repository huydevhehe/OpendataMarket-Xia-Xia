"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { API_BASE } from "@/lib/apiBase";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { apiError } from "@/lib/apiError";
import { useSubmitLock } from "@/hooks/useSubmitLock";

export type PayableDataset = { dataset_id: string; title: string; price_vnd: number };

interface PaymentPopupProps {
    open: boolean;
    onClose: (success?: boolean) => void;
    dataset: PayableDataset;
    userToken: string;
}

export default function PaymentPopup({ open, onClose, dataset, userToken }: PaymentPopupProps) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const [wallet, setWallet] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const lock = useSubmitLock();

    // Load wallet balance
    useEffect(() => {
        if (!open) return;

        const fetchWallet = async () => {
            try {
                const res = await fetch(`${API_BASE}/wallet/me`, {
                    headers: { Authorization: `Bearer ${userToken}` }
                });
                if (!res.ok) throw new Error(tr("Không thể tải số dư ví"));

                const data = await res.json();
                const balance = data?.wallet?.balance;
                if (typeof balance !== "number") {
                    throw new Error(tr("Dữ liệu số dư không hợp lệ"));
                }

                setWallet(balance);
            } catch (err) {
                toast.error(tr("Không thể tải số dư ví"));
            }
        };

        fetchWallet();
    }, [open]);

    const handleConfirm = async () => {
        setLoading(true);

        try {
            const res = await fetch(`${API_BASE}/order`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${userToken}`
                },
                body: JSON.stringify({
                    dataset_id: dataset.dataset_id,
                    payment_method: "wallet"
                })
            });

            const data = await res.json();

            if (!res.ok) {
                toast.error(apiError(data, tr("Thanh toán thất bại")));
            } else {
                toast.success(tr("Thanh toán thành công!"));
                onClose(true); // notify parent success
            }

        } catch (err) {
            toast.error(apiError(err, tr("Thanh toán thất bại")));
        }

        setLoading(false);
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose(false)}>
            <DialogContent className="bg-[#0f0f1a] border border-gray-700 text-white">
                <DialogHeader>
                    <DialogTitle className="text-xl">{tr("Xác nhận thanh toán")}</DialogTitle>
                </DialogHeader>

                <div className="mt-4 space-y-3">
                    <div>
                        <p className="text-gray-400">{tr("Tên dataset:")}</p>
                        <p className="text-lg font-semibold">{dataset.title}</p>
                    </div>

                    <div>
                        <p className="text-gray-400">{tr("Giá:")}</p>
                        <p className="text-green-400 font-bold text-lg">
                            NT$ {dataset.price_vnd.toLocaleString("zh-TW")} 元
                        </p>
                    </div>

                    <div>
                        <p className="text-gray-400">{tr("Số dư ví hiện tại:")}</p>
                        <p className="text-blue-400 font-semibold text-lg">
                            {wallet !== null ? `NT$ ${wallet.toLocaleString("zh-TW")} 元` : tr("Đang tải...")}
                        </p>
                    </div>

                    {wallet !== null && (
                        <div>
                            <p className="text-gray-400">{tr("Số dư sau khi trừ:")}</p>
                            <p className="text-yellow-400 font-semibold text-lg">
                                NT$ {(wallet - dataset.price_vnd).toLocaleString("zh-TW")} 元
                            </p>
                        </div>
                    )}

                    <div className="flex justify-between pt-5">
                        <Button 
                            variant="outline" 
                            className="border-gray-600 text-gray-300 hover:bg-gray-700"
                            onClick={() => onClose(false)}
                        >
                            {tr("Trở lại")}
                        </Button>

                        <Button 
                            disabled={loading || wallet === null || wallet < dataset.price_vnd}
                            onClick={() => lock(handleConfirm)}
                            className="bg-green-600 hover:bg-green-700"
                        >
                            {loading ? tr("Đang xử lý...") : tr("Xác nhận thanh toán")}
                        </Button>
                    </div>

                    {wallet !== null && wallet < dataset.price_vnd && (
                        <p className="text-red-400 text-sm pt-2">
                            {tr("Số dư không đủ. Hãy nạp thêm tiền vào ví.")}
                        </p>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
