"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { BarChart3, Database, DollarSign, ShoppingBag, Star, type LucideIcon } from "lucide-react";
import LoadError from "@/components/LoadError";
import { useDatasetBySellerId } from "@/hooks/dataset/useDataset";
import { useOrders } from "@/hooks/order/useOrder";
import { marketStats } from "@/lib/datasetStats";
import { getToken } from "@/lib/session";

export default function SellerStatsPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const { id } = useParams<{ id: string }>();
    const [token, setToken] = useState("");
    useEffect(() => setToken(getToken()), []);

    const datasets = useDatasetBySellerId(id);
    const orders = useOrders(token);

    if (datasets.isPending || orders.isPending) return <p className="text-center text-gray-400 mt-10">{tr("Đang tải...")}</p>;
    const error = datasets.error || orders.error;
    if (error) {
        return (
            <LoadError
                error={error}
                onRetry={() => {
                    datasets.refetch();
                    orders.refetch();
                }}
            />
        );
    }

    const list = datasets.data ?? [];
    const { rating, reviewCount } = marketStats(list);
    const sold = (orders.data ?? []).filter((o) => o.dataset?.seller_id === id && o.status === "completed");
    const revenue = sold.reduce((sum, o) => sum + o.total_amount, 0);

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                    <BarChart3 className="w-6 h-6 text-emerald-400" /> {tr("Thống kê hoạt động")}
                </h2>
                <p className="text-sm text-gray-400">
                    {tr("Tổng quan hiệu suất bán hàng và lượng tương tác với các dataset của bạn.")}
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                <Stat label={tr("Tổng doanh thu")} value={`NT$ ${revenue.toLocaleString("zh-TW")} 元`} note={tr("Không tính đơn đã hoàn tiền")} icon={DollarSign} color="text-emerald-400" />
                <Stat label={tr("Đơn hàng thành công")} value={String(sold.length)} note={tr("Không tính đơn đã hoàn tiền")} icon={ShoppingBag} color="text-cyan-400" />
                <Stat label={tr("Dataset đang bán")} value={String(list.filter((d) => d.is_active).length)} note={tr("Tổng cộng {0} dataset", list.length)} icon={Database} color="text-blue-400" />
                <Stat
                    label={tr("Điểm đánh giá trung bình")}
                    value={rating === null ? "—" : `${rating.toFixed(1)} / 5`}
                    note={rating === null ? tr("Chưa có đánh giá nào.") : tr("Từ {0} đánh giá", reviewCount)}
                    icon={Star}
                    color="text-yellow-400"
                />
            </div>
        </div>
    );
}

function Stat({ label, value, note, icon: Icon, color }: { label: string; value: string; note: string; icon: LucideIcon; color: string }) {
    return (
        <div className="rounded-xl bg-gray-900/70 border border-gray-800 p-5">
            <div className="flex items-center justify-between pb-2">
                <p className="text-sm text-gray-400 font-medium">{label}</p>
                <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <p className="text-2xl font-bold text-white">{value}</p>
            <p className="text-xs text-gray-500 mt-1">{note}</p>
        </div>
    );
}
