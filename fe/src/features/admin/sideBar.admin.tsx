"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { AlertTriangle, BarChart3, Database, Layers, Mail, ShieldCheck, Store, Users, Wallet } from "lucide-react";
import PanelSidebar from "@/components/PanelSidebar";

interface AdminSidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

export default function AdminSidebar(props: AdminSidebarProps) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const items = [
    { key: "dashboard", label: tr("Bảng điều khiển"), icon: BarChart3 },
    { key: "users", label: tr("Người dùng"), icon: Users },
    { key: "datasets", label: tr("Dataset"), icon: Database },
    { key: "sellers", label: tr("Duyệt người bán"), icon: Store },
    { key: "categories", label: tr("Danh mục"), icon: Layers },
    { key: "wallets", label: tr("Ví người dùng"), icon: Wallet },
    { key: "escrow", label: tr("Tiền giam (Escrow)"), icon: ShieldCheck },
    { key: "withdraw", label: tr("Rút tiền"), icon: Wallet },
    { key: "deposits", label: tr("Duyệt nạp tiền"), icon: Wallet },
    { key: "complaints", label: tr("Khiếu nại"), icon: AlertTriangle },
    { key: "messages", label: tr("Tin nhắn liên hệ"), icon: Mail },
  ];

  return <PanelSidebar title={tr("Trang quản trị")} logo={BarChart3} accent="from-blue-400 to-purple-500" items={items} {...props} />;
}
