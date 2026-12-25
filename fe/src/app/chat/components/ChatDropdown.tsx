"use client";

import { chatText } from "@/lib/chatMessages";
import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState } from "react";
import io, { Socket } from "socket.io-client";
import Link from "next/link";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MessageSquare } from "lucide-react";
import { useConversations } from "@/hooks/chat/useConversations";
import { decodeToken } from "@/lib/decodeToken";
import { Conversation } from "@/types";

const AvatarPlaceholder = ({ name }: { name: string }) => (
    <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white font-bold text-sm">
        {name.charAt(0).toUpperCase()}
    </div>
);

interface ChatDropdownProps {
    token: string;
    onSelectConversation: (c: Conversation) => void;
}

export default function ChatDropdown({ token, onSelectConversation }: ChatDropdownProps) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const [socket, setSocket] = useState<Socket | null>(null);
    const [unreadCount, setUnreadCount] = useState(0);
    const [hasNewMsg, setHasNewMsg] = useState(false);

    const { data: conversations, refetch } = useConversations(token);
    const decoded = decodeToken(token || "");

    useEffect(() => {
        if (!token) return;
        const s = io(API_BASE, {
            auth: { token },
            transports: ["websocket"],
        });
        setSocket(s);

        s.on("receive_message", (msg: { sender_id: string }) => {
            refetch();
            // Máy chủ gửi lại cả tin do chính mình gửi, tin đó không tính là chưa đọc
            if (msg.sender_id === decodeToken(token)?.user_id) return;
            setUnreadCount((prev) => prev + 1);
            setHasNewMsg(true);
            setTimeout(() => setHasNewMsg(false), 1500);
        });

        // ✅ Cleanup chuẩn cho TypeScript
        return () => {
            s.disconnect(); // không return gì hết
        };
    }, [token, refetch]);


    const formatShortTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit" });
    };
// ==============================================
// 🔥 Sort admin lên đầu + tin nhắn mới nhất
// ==============================================
const sortedConversations = conversations
    ?.slice()
    .sort((a, b) => {
        const aIsAdmin = a.seller?.role === "admin";
        const bIsAdmin = b.seller?.role === "admin";

        if (aIsAdmin && !bIsAdmin) return -1;  
        if (!aIsAdmin && bIsAdmin) return 1;

        const t1 = new Date(a.messages?.[0]?.created_at || 0).getTime();
        const t2 = new Date(b.messages?.[0]?.created_at || 0).getTime();
        return t2 - t1;
    });

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    className={`relative p-2 rounded-full transition-all duration-300 ${hasNewMsg ? "animate-pulse ring-2 ring-purple-500/40" : ""
                        }`}
                >
                    <MessageSquare className="w-5 h-5 text-purple-400" />
                    {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 bg-red-500 text-[10px] text-white rounded-full px-1.5">
                            {unreadCount}
                        </span>
                    )}
                </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
                align="end"
                className="w-80 bg-slate-900 border border-slate-800 shadow-xl p-1"
            >
                <DropdownMenuLabel className="text-purple-400 font-semibold p-2">
                    {tr("Tin nhắn gần đây")}
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-slate-800" />

                {sortedConversations && sortedConversations.length > 0 ? (
    sortedConversations.slice(0, 5).map((c: Conversation) => {

                        const partner =
                            decoded?.user_id === c.buyer_id ? c.seller : c.buyer;
                        const name =
                            partner?.full_name ||
                            partner?.email?.split("@")[0] ||
                            tr("Người dùng");
                        const lastMsg = c.messages?.[0];
                        const isUnread = lastMsg && !lastMsg.is_read && lastMsg.sender_id !== decoded?.user_id;

                        return (
                            <DropdownMenuItem
                                key={c.id}
                                onClick={() => onSelectConversation(c)}
                                className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all duration-200
                                    ${isUnread ? "bg-purple-900/40 hover:bg-purple-900/60" : "hover:bg-slate-800"}
                                `}
                            >
                                <div className="relative">
                                    <AvatarPlaceholder name={name} />
                                    {isUnread && (
                                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-blue-500 rounded-full border-2 border-slate-900 animate-pulse" />
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className={`truncate text-sm ${isUnread ? "font-bold text-white" : "font-semibold text-gray-200"}`}>
                                        {name}
                                    </p>
                                    <p className={`text-xs truncate mt-0.5 ${isUnread ? "font-medium text-purple-200" : "text-gray-400"}`}>
                                        {lastMsg?.content ? chatText(lastMsg.content) : tr("Không có tin nhắn")}
                                    </p>
                                </div>
                                {lastMsg?.created_at && (
                                    <p className={`text-[10px] ${isUnread ? "text-purple-300 font-medium" : "text-gray-500"}`}>
                                        {formatShortTime(lastMsg.created_at)}
                                    </p>
                                )}
                            </DropdownMenuItem>
                        );
                    })
                ) : (
                    <p className="text-gray-500 text-sm text-center p-4">
                        {tr("Không có hội thoại nào")}
                    </p>
                )}

                <DropdownMenuSeparator className="bg-slate-800" />
                <DropdownMenuItem asChild>
                    <Link
                        href="/chat"
                        target="_blank"
                        className="text-center w-full text-purple-400 font-semibold py-1.5 hover:text-purple-300 transition"
                    >
                        {tr("Xem tất cả tin nhắn")}
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
