// app/chat/page.tsx

"use client";
import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { MessageSquare, Sparkles } from "lucide-react";

export default function ChatDefaultPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    return (
        <div className="flex flex-col items-center justify-center flex-1 h-full bg-slate-950 p-6">
            {/* Glowing background blob */}
            <div className="absolute w-72 h-72 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative flex flex-col items-center text-center max-w-sm">
                {/* Icon */}
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(99,102,241,0.2)]">
                    <MessageSquare className="w-10 h-10 text-indigo-400" />
                </div>

                <h1 className="text-2xl font-bold text-white mb-2">{tr("Hộp thư của bạn")}</h1>
                <p className="text-gray-400 text-sm leading-relaxed mb-6">
                    {tr("Chọn một cuộc hội thoại từ danh sách bên trái để bắt đầu nhắn tin.")}
                </p>

                <div className="flex items-center gap-2 text-xs text-indigo-400/70 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-4 py-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{tr("Tin nhắn được mã hóa & bảo mật")}</span>
                </div>
            </div>
        </div>
    );
}
