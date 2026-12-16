"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ChatSidebar from "./components/ChatSidebar";
import { Menu } from "lucide-react";

// useSearchParams cần nằm trong Suspense thì Next mới build được
export default function ChatLayout({ children }: { children: React.ReactNode }) {
    return (
        <Suspense fallback={null}>
            <ChatShell>{children}</ChatShell>
        </Suspense>
    );
}

function ChatShell({ children }: { children: React.ReactNode }) {
    const [isSidebarOpen, setSidebarOpen] = useState(false);
    const searchParams = useSearchParams();
    const activeTab = (searchParams.get("tab") as "direct" | "follow") || "direct";

    return (
        <div className="flex h-[100dvh] bg-slate-950 text-white relative overflow-hidden">
            {/* Desktop Sidebar */}
            <div className="hidden md:flex md:w-[320px] lg:w-[360px] border-r border-slate-800 transition-all duration-300 ease-in-out">
                <ChatSidebar activeTab={activeTab} />
            </div>

            {/* Mobile Drawer Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 z-30 bg-black/50 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}
            <div className={`fixed inset-y-0 left-0 z-40 w-[85%] max-w-sm border-r border-slate-800 shadow-2xl transition-transform duration-300 ease-in-out md:hidden
                ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
            >
                <ChatSidebar activeTab={activeTab} onClose={() => setSidebarOpen(false)} />
            </div>

            {/* Main Chat Window */}
            <div className="flex-1 flex flex-col overflow-hidden relative">
                {/* Mobile Header */}
                <div className="flex md:hidden items-center justify-between p-4 border-b border-slate-800 bg-slate-900 shadow-md sticky top-0 z-20">
                    <button
                        onClick={() => setSidebarOpen(true)}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition"
                    >
                        <Menu className="w-5 h-5 text-indigo-400" />
                    </button>
                    <h1 className="font-semibold text-indigo-400 text-lg">Chat</h1>
                    <div className="w-8" />
                </div>

                {children}
            </div>
        </div>
    );
}

