"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { AlertTriangle, BarChart3, CreditCard, Database, ShieldCheck, ShoppingBag, Star } from "lucide-react";
import PanelSidebar from "@/components/PanelSidebar";

interface SellerSidebarProps {
    currentTab: string;
    onSelectTab: (tab: string) => void;
}

export default function SellerSidebar(props: SellerSidebarProps) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const items = [
        { key: "datasets", label: tr("Dataset của tôi"), icon: Database },
        { key: "orders", label: tr("Đơn hàng"), icon: ShoppingBag },
        { key: "reviews", label: tr("Đánh giá"), icon: Star },
        { key: "statistics", label: tr("Thống kê"), icon: BarChart3 },
        { key: "escrow", label: tr("Tiền đang giam"), icon: ShieldCheck },
        { key: "withdraw", label: tr("Rút tiền"), icon: CreditCard },
        { key: "complaints", label: tr("Khiếu nại"), icon: AlertTriangle },
    ];

    return <PanelSidebar title={tr("Kênh người bán")} logo={Database} accent="from-green-400 to-emerald-500" items={items} {...props} />;
}
