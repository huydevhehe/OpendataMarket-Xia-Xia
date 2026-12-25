"use client";

import { tr } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Globe, LogOut, Menu, User, X, type LucideIcon } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useUserProfile } from "@/hooks/user/useUser";
import { getToken, logoutAndRedirect } from "@/lib/session";

interface PanelSidebarProps {
  title: string;
  logo: LucideIcon;
  accent: string; // màu gradient của logo
  items: { key: string; label: string; icon: LucideIcon }[];
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

/** Thanh bên của trang admin và trang người bán: cố định trên máy tính, kéo ra bằng nút trên điện thoại */
export default function PanelSidebar({ title, logo: Logo, accent, items, currentTab, onSelectTab }: PanelSidebarProps) {
  const { locale, toggleLocale } = useLanguage();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  useEffect(() => setToken(getToken()), []);
  const { data: user } = useUserProfile(token, !!token);

  const current = items.find((item) => item.key === currentTab);

  return (
    <>
      <header className="md:hidden fixed top-0 inset-x-0 z-30 h-14 px-4 flex items-center gap-3 bg-gray-900 border-b border-gray-800">
        <button type="button" aria-label={tr("Mở menu")} aria-expanded={open} onClick={() => setOpen(true)} className="p-2 -ml-2 text-white">
          <Menu className="w-6 h-6" />
        </button>
        <span className="font-semibold text-white truncate">{current?.label ?? title}</span>
      </header>

      {open && <div className="md:hidden fixed inset-0 z-[60] bg-black/60" onClick={() => setOpen(false)} />}

      <aside
        className={`w-64 fixed inset-y-0 left-0 z-[70] md:z-20 bg-gray-900 border-r border-gray-800 flex flex-col transition-transform md:translate-x-0 md:visible ${
          open ? "translate-x-0 visible" : "-translate-x-full invisible"
        }`}
      >
        <div className="p-6 flex items-center space-x-3">
          <div className={`w-8 h-8 bg-gradient-to-r ${accent} rounded-lg flex items-center justify-center`}>
            <Logo className="text-white w-4 h-4" />
          </div>
          <span className="text-xl font-semibold text-white">{title}</span>
          <button type="button" aria-label={tr("Đóng menu")} onClick={() => setOpen(false)} className="md:hidden !ml-auto p-1 text-gray-300">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 space-y-1">
          {items.map(({ key, label, icon: Icon }) => (
            <button
              type="button"
              key={key}
              onClick={() => {
                onSelectTab(key);
                setOpen(false);
              }}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium text-left cursor-pointer transition-all ${
                currentTab === key ? "bg-gray-800 text-white" : "text-gray-400 hover:text-white hover:bg-gray-800"
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-800 space-y-3">
          <div className="flex items-center space-x-3">
            <div className={`w-8 h-8 shrink-0 bg-gradient-to-r ${accent} rounded-full flex items-center justify-center`}>
              <User className="text-white w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.full_name ?? "…"}</p>
              <p className="text-xs text-gray-400 truncate">{user?.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={toggleLocale}
              title={tr("Đổi ngôn ngữ")}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-2 text-xs text-gray-300 border border-gray-700 hover:bg-gray-800 rounded-lg"
            >
              <Globe className="w-4 h-4" /> {locale === "zh-TW" ? "繁體中文" : "Tiếng Việt"}
            </button>
            <button
              type="button"
              onClick={() => logoutAndRedirect()}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-2 text-xs text-gray-300 border border-gray-700 hover:bg-gray-800 rounded-lg"
            >
              <LogOut className="w-4 h-4" /> {tr("Đăng xuất")}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
