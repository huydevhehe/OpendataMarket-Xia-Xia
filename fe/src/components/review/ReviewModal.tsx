"use client";

import { apiError } from "@/lib/apiError";
import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useState, useEffect } from "react";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";

interface ReviewModalProps {
    open: boolean;
    onClose: () => void;
    datasetId: string;
    orderId: string | null;
    onSubmitted?: (review: unknown) => void;
}

export default function ReviewModal({ open, onClose, datasetId, orderId, onSubmitted }: ReviewModalProps) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const router = useRouter();

    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");

    // Khi popup mở → reset input
    useEffect(() => {
        if (open) {
            setRating(5);
            setComment("");
        }
    }, [open]);

    // Không render nếu open = false (đặt sau các hook)
    if (!open) return null;

    const submitReview = async () => {
        try {
            const token = getToken();

            const res = await fetch(`${API_BASE}/review`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    dataset_id: datasetId,
                    order_id: orderId,
                    rating,
                    comment,
                }),
            });

            const data = await res.json();

            if (res.ok) {
                alert(tr("Đánh giá thành công!"));

                // Cập nhật UI không reload
                if (onSubmitted) onSubmitted(data);

                // Xóa query ?review=1&order_id=...
                router.replace(`/dataset/${datasetId}`);

                onClose();
            } else {
                alert(apiError(data, tr("Lỗi đánh giá!")));
            }
        } catch (err) {
            console.log(err);
            alert(tr("Lỗi server."));
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-slate-900 p-6 rounded-xl w-[90%] max-w-md border border-slate-700 shadow-xl">

                <h2 className="text-xl font-bold text-white mb-3">{tr("Đánh giá dataset")}</h2>

                <p className="text-gray-400 text-sm mb-3">
                    {tr("Mã đơn hàng:")} {orderId}
                </p>

                {/* STAR RATING */}
                <div className="flex gap-2 mb-4">
                    {[1, 2, 3, 4, 5].map((num) => (
                        <Star
                            key={num}
                            size={28}
                            onClick={() => setRating(num)}
                            className={`cursor-pointer ${
                                num <= rating ? "text-yellow-400 fill-yellow-400" : "text-gray-500"
                            }`}
                        />
                    ))}
                </div>

                {/* COMMENT */}
                <textarea
                    className="w-full p-2 bg-slate-800 text-white rounded mb-4 resize-none"
                    rows={3}
                    placeholder={tr("Nhận xét của bạn...")}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                />

                <div className="flex justify-end gap-2">
                    <button
                        onClick={() => {
                            router.replace(`/dataset/${datasetId}`);
                            onClose();
                        }}
                        className="px-4 py-2 rounded bg-gray-600 text-white"
                    >
                        {tr("Hủy")}
                    </button>
                    <button
                        onClick={submitReview}
                        className="px-4 py-2 rounded bg-yellow-500 text-black font-bold"
                    >
                        {tr("Gửi đánh giá")}
                    </button>
                </div>
            </div>
        </div>
    );
}
