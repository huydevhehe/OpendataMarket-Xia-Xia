"use client";

import { chatText } from "@/lib/chatMessages";
import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { useEffect, useRef } from "react";
import { ShieldCheck } from "lucide-react";

interface MessageListProps {
  messages: any[];
  currentUserId: string | null;
  isLoading?: boolean;
}

function formatTime(dateString: string) {
  if (!dateString) return "";
  const d = new Date(dateString);
  return d.toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit" });
}

// Xác định role từ message (dựa vào sender object hoặc field role)
function getSenderRole(m: any): "admin" | "seller" | "buyer" | "unknown" {
  const role = m.sender?.role || m.sender_role || "";
  if (role === "admin") return "admin";
  if (role === "seller") return "seller";
  if (role === "buyer") return "buyer";
  return "unknown";
}

// Màu bubble theo role
function getBubbleStyle(role: "admin" | "seller" | "buyer" | "unknown", isMe: boolean) {
  if (isMe) return "bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-900/30";
  if (role === "admin") return "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-900/30";
  if (role === "seller") return "bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md";
  if (role === "buyer") return "bg-slate-700 text-white shadow-md";
  return "bg-slate-700 text-white";
}

// Badge nhỏ hiện role
function RoleBadge({ role }: { role: "admin" | "seller" | "buyer" | "unknown" }) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  if (role === "admin") return (
    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
      <ShieldCheck className="w-2.5 h-2.5" /> Admin
    </span>
  );
  if (role === "seller") return (
    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
      {tr("Seller")}
    </span>
  );
  if (role === "buyer") return (
    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
      {tr("Buyer")}
    </span>
  );
  return null;
}

export default function MessageList({ messages, currentUserId, isLoading }: MessageListProps) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (isLoading)
    return <div className="p-4 text-gray-400">{tr("Đang tải...")}</div>;

  const uniqueMessages = Array.from(
    new Map(messages.map((m) => [m.id, m])).values()
  );

  return (
    <div className="flex flex-col gap-3 p-4 overflow-y-auto h-full">
      {uniqueMessages.map((m) => {
        const isMe = m.sender_id === currentUserId;
        const role = getSenderRole(m);
        const name = m.sender_name || m.sender?.full_name || tr("Không rõ");

        return (
          <div
            key={m.id}
            className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
          >
            {/* Tên + Badge role */}
            <div className={`flex items-center gap-1.5 mb-1 ${isMe ? "flex-row-reverse" : "flex-row"}`}>
              <span className="text-xs text-gray-400 font-medium">{name}</span>
              {!isMe && <RoleBadge role={role} />}
              {isMe && <span className="text-[10px] text-purple-400 font-bold">{tr("Bạn")}</span>}
            </div>

            {/* Bubble */}
            <div className={`px-4 py-2.5 rounded-2xl max-w-xs md:max-w-sm text-sm leading-relaxed ${getBubbleStyle(role, isMe)}
              ${isMe ? "rounded-tr-sm" : "rounded-tl-sm"}
            `}>
              {chatText(m.content)}
            </div>

            {/* Thời gian */}
            <span className="text-[11px] text-gray-600 mt-1">
              {formatTime(m.created_at)}
            </span>
          </div>
        );
      })}

      <div ref={bottomRef} />
    </div>
  );
}
