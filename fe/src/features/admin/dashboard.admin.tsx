"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import LoadError from "@/components/LoadError";
import api from "@/lib/axios";
import { getToken } from "@/lib/session";

interface Overview {
  users: number;
  sellers: number;
  active_datasets: number;
  orders: number;
  sales_total: number;
  holding_total: number;
  pending_deposits: number;
  pending_withdraws: number;
  pending_sellers: number;
  open_complaints: number;
  new_messages: number;
}

const money = (v: number) => `NT$ ${v.toLocaleString("zh-TW")} 元`;

/** Trang tổng quan: việc đang chờ admin và số liệu của sàn, bấm vào ô để mở đúng mục */
export default function AdminDashboard({ onSelectTab }: { onSelectTab: (tab: string) => void }) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const res = await api.get<Overview>("/admin/overview", { headers: { Authorization: `Bearer ${getToken()}` } });
      return res.data;
    },
    refetchOnMount: "always",
  });

  if (isLoading) return <p className="text-center text-gray-400 mt-10">{tr("Đang tải...")}</p>;
  if (error || !data) return <LoadError error={error} onRetry={refetch} />;

  const tasks = [
    { tab: "deposits", label: tr("Yêu cầu nạp tiền chờ duyệt"), value: data.pending_deposits },
    { tab: "withdraw", label: tr("Yêu cầu rút tiền chờ duyệt"), value: data.pending_withdraws },
    { tab: "sellers", label: tr("Đăng ký bán hàng chờ duyệt"), value: data.pending_sellers },
    { tab: "complaints", label: tr("Khiếu nại chưa xử lý xong"), value: data.open_complaints },
    { tab: "messages", label: tr("Tin nhắn liên hệ chưa xử lý"), value: data.new_messages },
  ];
  const figures = [
    { tab: "users", label: tr("Người dùng"), value: String(data.users) },
    { tab: "users", label: tr("Người bán"), value: String(data.sellers) },
    { tab: "datasets", label: tr("Dataset đang bán"), value: String(data.active_datasets) },
    { tab: "escrow", label: tr("Đơn hàng thành công"), value: String(data.orders) },
    { tab: "escrow", label: tr("Tổng tiền bán"), value: money(data.sales_total) },
    { tab: "escrow", label: tr("Tiền đang giữ hộ"), value: money(data.holding_total) },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">{tr("Bảng điều khiển")}</h1>

      <section>
        <h2 className="text-lg font-semibold mb-3">{tr("Việc đang chờ")}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {tasks.map((task) => (
            <button
              type="button"
              key={task.tab}
              onClick={() => onSelectTab(task.tab)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                task.value ? "border-amber-500/60 bg-amber-500/10 hover:bg-amber-500/20" : "border-gray-800 bg-gray-900/70 hover:bg-gray-800"
              }`}
            >
              <p className={`text-3xl font-bold ${task.value ? "text-amber-300" : "text-gray-300"}`}>{task.value}</p>
              <p className="mt-1 text-sm text-gray-300">{task.label}</p>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">{tr("Số liệu của sàn")}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {figures.map((figure) => (
            <button
              type="button"
              key={figure.label}
              onClick={() => onSelectTab(figure.tab)}
              className="rounded-xl border border-gray-800 bg-gray-900/70 hover:bg-gray-800 p-5 text-left transition-colors"
            >
              <p className="text-sm text-gray-400">{figure.label}</p>
              <p className="mt-1 text-2xl font-bold text-white">{figure.value}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
