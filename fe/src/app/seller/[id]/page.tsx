"use client";

import Background from "@/components/background";
import SellerSidebar from "@/features/seller/sideBar.seller";
import { useAuthGuard } from "@/hooks/auth/useAuthGuard";
import { useState } from "react";

import SellerEscrowPage from "@/features/seller/escrow.seller";
import SellerWithdrawPage from "@/features/seller/withdraw.seller";

// 🧩 Import các tab component
import SellerDatasetPage from "@/features/seller/myDatasets.seller";
import SellerOrderPage from "@/features/seller/orders.seller";
import SellerReviewPage from "@/features/seller/reviews.seller";
import SellerStatsPage from "@/features/seller/statistics.seller";

// ⭐ NEW: import trang khiếu nại
import SellerComplaintPage from "@/features/seller/complaints.seller";

export default function SellerDashboardPage() {
    useAuthGuard(["seller", "admin"]); // chặn chưa đăng nhập hoặc không đúng role
    const [tab, setTab] = useState("datasets");

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white overflow-x-hidden">
            <div className="relative z-0">
                <Background />
                <div className="flex">

                    {/* Sidebar cố định bên trái */}
                    <SellerSidebar currentTab={tab} onSelectTab={setTab} />

                    {/* Main content */}
                    <main className="flex-1 min-w-0 p-4 pt-20 md:p-6 md:ml-64 hidden-scrollbar">

                        {tab === "datasets" && <SellerDatasetPage />}
                        {tab === "orders" && <SellerOrderPage />}

                        {/* ⭐ NEW: tab khiếu nại */}
                        {tab === "complaints" && <SellerComplaintPage />}

                        {tab === "reviews" && <SellerReviewPage />}
                        {tab === "statistics" && <SellerStatsPage />}

                        {tab === "escrow" && <SellerEscrowPage />}
                        {tab === "withdraw" && <SellerWithdrawPage />}
                    </main>

                </div>
            </div>
        </div>
    );
}
