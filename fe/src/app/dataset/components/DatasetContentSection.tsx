"use client";

import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import {
    ShieldCheck,
    Info,
    Database,
} from "lucide-react";

import { Dataset } from "@/types";
import { useDatasetPreview } from "@/hooks/dataset/useDatasetPreview";
import { useParams } from "next/navigation";

/* =======================================================
   🧠 Helper: Suy luận kiểu dữ liệu và mô tả thông minh
======================================================= */
function inferColumnType(values: any[]): string {
    const sampleValues = values.slice(0, 10).filter(v => v !== null && v !== undefined);
    if (sampleValues.length === 0) return "unknown";

    const isNumber = sampleValues.every(v => !isNaN(Number(v)));
    if (isNumber) {
        const hasDecimal = sampleValues.some(v => String(v).includes("."));
        return hasDecimal ? "float" : "integer";
    }

    const isBoolean = sampleValues.every(v =>
        ["true", "false", true, false].includes(String(v).toLowerCase())
    );
    if (isBoolean) return "boolean";

    const isDate = sampleValues.every(v => !isNaN(Date.parse(v)));
    if (isDate) return "date";

    return "string";
}

/** Vài giá trị thật trong cột để người mua hình dung */
function exampleValues(values: unknown[]): string {
    const found = [...new Set(values.filter((v) => v !== null && v !== undefined && v !== "").map(String))];
    return found.slice(0, 3).join(" · ") || "—";
}

/* =======================================================
   🧩 Component chính
======================================================= */
export default function DatasetContentSection({ dataset }: { dataset: Dataset }) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const datasetTags = Array.isArray(dataset.tags) ? dataset.tags : [];
    const { id } = useParams();
    const { data: previewData, isLoading } = useDatasetPreview(id as string);

    // 🧭 Metadata thật
    const metadata = {
        rows: previewData?.total_rows?.toLocaleString() ?? "—",
        columns: previewData?.total_columns ?? "—",
        format: dataset.file_format || "CSV",
        size: dataset.file_size_mb ? `${dataset.file_size_mb} MB` : "—",
        updated: dataset.updated_at,
    };

    const readable = !!previewData?.columns?.length;

    return (
        <section className="bg-[#111827]/80 rounded-xl border border-[#2A2E35] p-8 shadow-lg space-y-10">
            {/* ================= Header ================= */}
            <div className="flex flex-wrap justify-between items-center border-b border-[#2A2E35] pb-4">
                <div className="flex items-center gap-3 text-sm text-gray-400">
                    <ShieldCheck className="w-5 h-5 text-green-400" />
                    <span>{tr("Verified Provider")}</span>
                </div>
                <span className="text-xs bg-purple-700/30 px-3 py-1 rounded-full text-purple-300">
                    {dataset.category?.name}
                </span>
            </div>

            {/* ================= Dataset Info ================= */}
            <div>
                <h2 className="text-4xl font-bold text-gray-100 mb-4">
                    {dataset.title}
                </h2>
                <p className="text-gray-400 leading-relaxed">
                    {dataset.description ||
                        tr("Không có mô tả chi tiết cho dataset này. Bạn có thể liên hệ người bán để biết thêm thông tin.")}
                </p>
            </div>

            {/* ================= Quick Stats ================= */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                {[
                    { label: tr("Định dạng"), value: metadata.format },
                    { label: tr("Số dòng"), value: isLoading ? "..." : metadata.rows },
                    { label: tr("Số cột"), value: isLoading ? "..." : metadata.columns },
                    { label: tr("Kích thước"), value: metadata.size },
                ].map((stat, i) => (
                    <div
                        key={i}
                        className="bg-[#1a1f2e] border border-gray-700 rounded-lg py-3"
                    >
                        <p className="text-purple-400 font-bold text-lg">{stat.value}</p>
                        <p className="text-gray-400 text-xs">{stat.label}</p>
                    </div>
                ))}
            </div>

            {/* ================= Technical Overview ================= */}
            <div className="bg-[#0f172a]/80 p-6 rounded-lg border border-gray-700 space-y-4">
                <h3 className="text-xl font-semibold flex items-center gap-2 text-gray-100">
                    <Info className="w-5 h-5 text-purple-400" /> {tr("Tổng quan kỹ thuật")}
                </h3>
                <p className="text-gray-400 text-sm leading-relaxed">
                    {isLoading
                        ? tr("Đang tải dữ liệu...")
                        : readable
                            ? tr("File {0} gồm {1} dòng và {2} cột, dung lượng {3}, cập nhật ngày {4}.", metadata.format.toUpperCase(), metadata.rows, metadata.columns, metadata.size, new Date(metadata.updated).toLocaleDateString(dateLocale()))
                            : tr("File {0}, dung lượng {1}, cập nhật ngày {2}. Định dạng này không xem trước được trên web.", metadata.format.toUpperCase(), metadata.size, new Date(metadata.updated).toLocaleDateString(dateLocale()))}
                </p>
                {readable && (
                    <p className="text-gray-400 text-sm leading-relaxed">
                        {tr("Các cột dữ liệu:")} <span className="text-gray-200">{previewData.columns.join(", ")}</span>
                    </p>
                )}
            </div>

            {/* ================= Data Schema Table ================= */}
            <div className="bg-[#0f172a]/80 p-6 rounded-lg border border-gray-700 space-y-4">
                <h3 className="text-xl font-semibold flex items-center gap-2 text-gray-100">
                    <Database className="w-5 h-5 text-green-400" /> {tr("Cấu trúc dữ liệu")}
                </h3>

                <div className="overflow-x-auto">
                    <table className="min-w-full text-sm text-gray-300 border-collapse">
                        <thead className="text-gray-400 border-b border-gray-700">
                            <tr>
                                <th className="text-left py-2 px-4">{tr("Cột")}</th>
                                <th className="text-left py-2 px-4">{tr("Kiểu")}</th>
                                <th className="text-left py-2 px-4">{tr("Giá trị ví dụ")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr>
                                    <td colSpan={3} className="text-center py-4 text-gray-500">
                                        {tr("Đang tải cấu trúc dữ liệu...")}
                                    </td>
                                </tr>
                            ) : previewData?.columns && previewData.columns.length > 0 ? (
                                previewData.columns.map((col: string, i: number) => {
                                    const values = previewData.rows?.map(r => r[col]) ?? [];
                                    const type = inferColumnType(values);
                                    const desc = exampleValues(values);
                                    return (
                                        <tr
                                            key={i}
                                            className="border-b border-gray-800 hover:bg-gray-800/40 transition-colors"
                                        >
                                            <td className="py-2 px-4 font-medium text-gray-200">{col}</td>
                                            <td className="py-2 px-4 text-purple-400">{type}</td>
                                            <td className="py-2 px-4 text-gray-400">{desc}</td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={3} className="text-center py-4 text-gray-500">
                                        {tr("Không tìm thấy cấu trúc dữ liệu.")}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {datasetTags.length > 0 && (
                <div>
                    <h3 className="text-md font-medium text-gray-300 mb-3">{tr("Tags")}</h3>
                    <div className="flex flex-wrap gap-2">
                        {datasetTags.map((tag: any) => (
                            <span
                                key={tag.tag_id}
                                className="px-4 py-2 rounded-full bg-[#1E2230] border border-[#3E444B] text-sm text-gray-300 hover:bg-purple-700/20 transition-all"
                            >
                                #{tag.name}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
