"use client";

import { dateLocale, tr } from "@/lib/i18n";
import { getToken } from "@/lib/session";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    FileText,
    BarChart,
    ShieldCheck,
    Download,
    DollarSign,
    Info,
    Database,
    ScrollText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dataset } from "@/types";
import { useDatasetPreview } from "@/hooks/dataset/useDatasetPreview";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import ChatWithSellerButton from "@/components/ChatWithSellerButton";
import { useLanguage } from "@/context/LanguageContext";
import { isFreeDataset } from "@/lib/datasetStats";
import { startDownload } from "@/lib/startDownload";

export default function DatasetOverview({ dataset }: { dataset: Dataset }) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const [activeTab, setActiveTab] = useState<"info" | "preview" | "license">("info");
    const { id } = useParams();
    const { data: previewData, isLoading, error } = useDatasetPreview(id as string, 5);

    // 🧭 Metadata thật
    const metadata = {
        rows: previewData?.total_rows?.toLocaleString() ?? "—",
        columns: previewData?.total_columns ?? "—",
        format: dataset.file_format || "CSV",
        size: dataset.file_size_mb ? `${dataset.file_size_mb} MB` : "—",
        updated: dataset.updated_at,
    };

    const isFree = isFreeDataset(dataset);

    // ⚙️ Xử lý tải hoặc mua dataset
    const handleAction = () => {
        if (!dataset.file_url) {
            toast.error(tr("❌ Dataset này chưa có file để tải."));
            return;
        }

        // 🔹 Miễn phí → tải ngay
        if (isFree) {
            startDownload(dataset.dataset_id);
            return;
        }

        // 🔹 Nếu chưa đăng nhập → yêu cầu đăng nhập
        if (!getToken()) {
            toast.warning(tr("⚠️ Bạn cần đăng nhập để mua hoặc tải dataset này!"));
            return;
        }

        // 🔹 Nếu có giá VNĐ → chuyển sang trang thanh toán VNĐ
        if (dataset.price_vnd && dataset.price_vnd > 0) {
            window.location.href = `/dataset/${dataset.dataset_id}/payment`;
            return;
        }

        // 🔹 Nếu có giá ETH → xử lý sau (web3 hoặc chuyển hướng)
        if (dataset.price_eth && dataset.price_eth > 0) {
            toast.info(tr("🪙 Chức năng thanh toán bằng ETH sẽ sớm được cập nhật."));
            return;
        }

        toast.error(tr("Không thể xác định phương thức mua dataset này."));
    };

    return (
        <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="bg-[#151823]/90 rounded-xl border border-gray-800 p-6 md:p-8 shadow-xl backdrop-blur-md"
        >
            {/* 🧭 Tabs */}
            <div className="flex flex-wrap justify-center md:justify-start gap-2 mb-8">
                {[
                    { id: "info", label: tr("Thông tin"), icon: Info },
                    { id: "preview", label: tr("Preview"), icon: Database },
                    { id: "license", label: tr("License"), icon: ScrollText },
                ].map((tab) => (
                    <Button
                        key={tab.id}
                        variant={activeTab === tab.id ? "default" : "outline"}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`flex items-center gap-2 rounded-full text-sm transition-all duration-200 ${activeTab === tab.id
                            ? "bg-gradient-to-r from-purple-500 to-green-400 text-white shadow-lg"
                            : "bg-slate-800 border border-gray-700 text-gray-300 hover:bg-slate-700"
                            }`}
                    >
                        <tab.icon className="w-4 h-4" /> {tab.label}
                    </Button>
                ))}
            </div>

            {/* 🧠 Tab content */}
            <AnimatePresence mode="wait">
                {activeTab === "info" && (
                    <motion.div
                        key="info"
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -30 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-6"
                    >
                        <h3 className="text-xl font-semibold text-gray-100 flex items-center gap-2">
                            <FileText className="w-5 h-5 text-purple-400" /> {tr("Thông tin Dataset")}
                        </h3>

                        <div className="space-y-2 text-sm text-gray-300">
                            <div className="flex justify-between">
                                <span>{tr("📦 Số dòng:")}</span> <span>{metadata.rows}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>{tr("🧱 Số cột:")}</span> <span>{metadata.columns}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>{tr("💾 Dung lượng:")}</span> <span>{metadata.size}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>{tr("📁 Định dạng:")}</span> <span>{metadata.format}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>{tr("🕒 Cập nhật:")}</span>
                                <span>{new Date(metadata.updated).toLocaleDateString(dateLocale())}</span>
                            </div>
                        </div>

                    </motion.div>
                )}

                {activeTab === "preview" && (
                    <motion.div
                        key="preview"
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -30 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-6"
                    >
                        <h3 className="text-xl font-semibold text-gray-100 flex items-center gap-2">
                            <BarChart className="w-5 h-5 text-purple-400" /> {tr("Dataset Preview")}
                        </h3>

                        <div className="bg-[#0f172a] p-3 rounded-lg border border-gray-700 overflow-x-auto text-sm text-gray-300">
                            {isLoading ? (
                                <p className="text-gray-500">{tr("Đang tải dữ liệu...")}</p>
                            ) : error ? (
                                <p className="text-red-400">{tr("Không thể tải preview.")}</p>
                            ) : previewData?.rows?.length ? (
                                <table className="min-w-full text-xs border-collapse">
                                    <thead>
                                        <tr>
                                            {previewData.columns?.map((col: string) => (
                                                <th
                                                    key={col}
                                                    className="border-b border-gray-600 p-2 text-gray-400 text-left"
                                                >
                                                    {col}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {previewData.rows.slice(0, 5).map((row: any, i: number) => (
                                            <tr key={i} className="hover:bg-gray-800/30">
                                                {previewData.columns.map((col: string) => (
                                                    <td key={col} className="p-2 border-b border-gray-700">
                                                        {String(row[col] ?? "")}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <p className="text-gray-400">{tr("Không có dữ liệu để hiển thị.")}</p>
                            )}
                        </div>

                    </motion.div>
                )}

                {activeTab === "license" && (
                    <motion.div
                        key="license"
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -30 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-6"
                    >
                        <h3 className="text-xl font-semibold text-gray-100 flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-green-400" /> {tr("Giấy phép sử dụng")}
                        </h3>
                        <p className="text-gray-400 text-sm leading-relaxed">
                            📜 <strong>{tr("License:")}</strong> {tr("CC BY 4.0 — Cho phép sao chép, chỉnh sửa, chia sẻ và sử dụng thương mại, miễn là ghi nguồn tác giả.")}
                        </p>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* 🛒 CTA Section */}
            <div className="pt-8 border-t border-gray-700 space-y-3">
                <Button
                    onClick={handleAction}
                    className={`w-full flex items-center justify-center gap-2 rounded-full text-white transition-all ${isFree
                        ? "bg-green-600 hover:bg-green-700"
                        : "bg-gradient-to-r from-purple-500 to-blue-500 hover:opacity-90"
                        }`}
                >
                    {isFree ? (
                        <>
                            <Download className="w-4 h-4" /> {tr("免費下載 (Free Download)")}
                        </>
                    ) : dataset.price_vnd && dataset.price_vnd > 0 ? (
                        <>
                            <DollarSign className="w-4 h-4" /> NT$ {dataset.price_vnd.toLocaleString("zh-TW")} 元
                        </>
                    ) : dataset.price_eth && dataset.price_eth > 0 ? (
                        <>
                            <Download className="w-4 h-4" /> {dataset.price_eth} ETH
                        </>
                    ) : (
                        <>
                            <Download className="w-4 h-4" /> {tr("暫無報價")}
                        </>
                    )}
                </Button>

                {/* 💬 Nút chat với người bán */}
                {dataset?.seller?.user_id && (
                    <ChatWithSellerButton sellerId={dataset.seller.user_id} />
                )}
            </div>
        </motion.section>
    );
}
