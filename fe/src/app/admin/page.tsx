"use client";

import Background from "@/components/background";
import AdminSidebar from "@/features/admin/sideBar.admin";
import { useAuthGuard } from "@/hooks/auth/useAuthGuard";
import { useEffect, useState } from "react";

import CategoryManager from "@/features/admin/category.admin";
import UserManager from "@/features/admin/user.admin";
import AdminDatasetPage from "@/features/admin/dataset.admin";
import SellerAdmin from "@/features/admin/seller.admin";

// ⭐ THÊM 2 FEATURE
import EscrowAdminFeature from "@/features/admin/escrow.admin";
import WithdrawAdminFeature from "@/features/admin/withdraw.admin";
import WalletAdminFeature from "@/features/admin/wallet.admin";

// ⭐ THÊM MỚI: KHIẾU NẠI ADMIN
import AdminComplaintPage from "@/features/admin/complaints.admin";
import AdminDepositPage from "@/features/admin/deposit.admin";
import AdminDashboard from "@/features/admin/dashboard.admin";
import AdminMessages from "@/features/admin/messages.admin";

export default function AdminHome() {
  useAuthGuard();
  const [tab, setTab] = useState("dashboard");

  // Nhớ tab đang mở để tải lại trang không bị về "Bảng điều khiển"
  useEffect(() => {
    const saved = sessionStorage.getItem("adminTab");
    if (saved && saved !== "settings") setTab(saved); // bản cũ có tab "settings"
  }, []);

  const selectTab = (key: string) => {
    sessionStorage.setItem("adminTab", key);
    setTab(key);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-white overflow-x-hidden">
      <div className="relative z-0">
        <Background />
        <div className="flex">
          <AdminSidebar currentTab={tab} onSelectTab={selectTab} />

          <main className="flex-1 min-w-0 p-4 pt-20 md:p-6 text-white hidden-scrollbar md:ml-64">
            {tab === "dashboard" && <AdminDashboard onSelectTab={selectTab} />}

            {tab === "users" && <UserManager />}
            {tab === "datasets" && <AdminDatasetPage />}
            {tab === "categories" && <CategoryManager />}
            {tab === "sellers" && <SellerAdmin />}
            {tab === "wallets" && <WalletAdminFeature />}

            {/* TIỀN GIAM */}
            {tab === "escrow" && <EscrowAdminFeature />}

            {/* RÚT TIỀN */}
            {tab === "withdraw" && <WithdrawAdminFeature />}

            {/* ⭐ TAB MỚI: KHIẾU NẠI */}
            {tab === "complaints" && <AdminComplaintPage />}

            {/* ⭐ DUYỆT NẠP TIỀN */}
            {tab === "deposits" && <AdminDepositPage />}

            {tab === "messages" && <AdminMessages />}
          </main>
        </div>
      </div>
    </div>
  );
}
