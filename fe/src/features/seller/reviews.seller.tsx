"use client";

import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import LoadError from "@/components/LoadError";
import { useReviews } from "@/hooks/review/useReview";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Star, MessageSquare } from "lucide-react";

export default function SellerReviewPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const { data: reviews, isLoading, error, refetch } = useReviews();

    if (isLoading) {
        return <div className="p-6 text-gray-400">{tr("Đang tải đánh giá...")}</div>;
    }

    if (error) {
        return <LoadError error={error} onRetry={refetch} />;
    }

    const reviewList = reviews || [];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                        <Star className="w-6 h-6 text-yellow-400" /> {tr("Quản lý Đánh giá")}
                    </h2>
                    <p className="text-sm text-gray-400">
                        {tr("Xem các nhận xét và phản hồi của người mua về dataset của bạn.")}
                    </p>
                </div>
            </div>

            {reviewList.length === 0 ? (
                <Card className="bg-gray-900/60 border-gray-800 p-8 text-center text-gray-400">
                    <MessageSquare className="w-10 h-10 mx-auto mb-2 text-gray-600" />
                    <p>{tr("Chưa có đánh giá nào từ người mua.")}</p>
                </Card>
            ) : (
                <div className="grid gap-4">
                    {reviewList.map((review: any) => (
                        <Card key={review.review_id} className="bg-gray-900/70 border-gray-800 p-5">
                            <CardHeader className="p-0 mb-3 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-white text-base font-semibold">
                                        {review.buyer?.full_name || tr("Người mua ẩn danh")}
                                    </CardTitle>
                                    <p className="text-xs text-gray-500">
                                        {review.dataset?.title ? `${review.dataset.title} · ` : ""}
                                        {review.created_at ? new Date(review.created_at).toLocaleDateString(dateLocale()) : ""}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1 bg-yellow-500/10 px-3 py-1 rounded-full border border-yellow-500/20">
                                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                                    <span className="text-yellow-400 font-bold text-sm">{review.rating} / 5</span>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0 text-sm text-gray-300">
                                <p className="mb-2 italic">"{review.comment || tr("Không có nội dung nhận xét.")}"</p>
                                {review.reply && (
                                    <div className="mt-3 p-3 bg-gray-800/80 rounded-lg border border-gray-700 text-xs text-emerald-300">
                                        <span className="font-semibold text-white">{tr("Phản hồi của bạn:")} </span>
                                        {review.reply}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
