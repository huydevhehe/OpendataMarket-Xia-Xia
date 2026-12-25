"use client";

import { chatText } from "@/lib/chatMessages";
import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { getToken } from "@/lib/session";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useConversations } from "@/hooks/chat/useConversations";
import { useAdminFollow } from "@/hooks/chat/useAdminFollow";
import { decodeToken } from "@/lib/decodeToken";
import { MessageSquare, Users, LogIn, LogOut, Search } from "lucide-react";
import { joinConversation, leaveConversation } from "@/services/chatService";
import { useQueryClient } from "@tanstack/react-query";

interface ChatSidebarProps {
    activeTab?: "direct" | "follow";
    onClose?: () => void;
}

export default function ChatSidebar({ activeTab = "direct", onClose }: ChatSidebarProps) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const [token, setToken] = useState("");
    const [search, setSearch] = useState("");
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const t = getToken();
        setToken(t);
    }, []);

    const decoded = decodeToken(token);
    const queryClient = useQueryClient();
    const { data: directList } = useConversations(token);
    const { data: followList } = useAdminFollow(token);

    const handleJoin = async (conversationId: string) => {
        try {
            await joinConversation(token, conversationId);
            queryClient.invalidateQueries({ queryKey: ["admin_follow_conversations"] });
            queryClient.invalidateQueries({ queryKey: ["chat_conversations"] });
        } catch (e) {
            console.error("Join failed", e);
        }
    };

    const handleLeave = async (conversationId: string) => {
        try {
            await leaveConversation(token, conversationId);
            queryClient.invalidateQueries({ queryKey: ["admin_follow_conversations"] });
            queryClient.invalidateQueries({ queryKey: ["chat_conversations"] });
        } catch (e) {
            console.error("Leave failed", e);
        }
    };

    const conversations = activeTab === "follow" ? followList : directList;

    const getAvatarGradient = (id: string) => {
        const gradients = [
            "from-indigo-500 to-purple-600",
            "from-pink-500 to-rose-600",
            "from-emerald-500 to-teal-600",
            "from-amber-500 to-orange-600",
            "from-cyan-500 to-blue-600",
        ];
        return gradients[id.charCodeAt(0) % gradients.length];
    };

    const Avatar = ({ name, id }: { name: string; id: string }) => (
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${getAvatarGradient(id)} flex items-center justify-center text-white font-bold text-base flex-shrink-0 shadow-lg`}>
            {name.charAt(0).toUpperCase()}
        </div>
    );

    const formatShortTime = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diff = (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
        if (diff < 1) return date.toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit" });
        if (diff < 7) return date.toLocaleDateString(dateLocale(), { weekday: "short" });
        return date.toLocaleDateString(dateLocale(), { day: "2-digit", month: "2-digit" });
    };

    const sorted = conversations
        ?.slice()
        .sort((a, b) => {
            const aIsAdmin = a.seller?.role === "admin";
            const bIsAdmin = b.seller?.role === "admin";
            if (aIsAdmin && !bIsAdmin) return -1;
            if (!aIsAdmin && bIsAdmin) return 1;
            const t1 = new Date(a.messages?.[0]?.created_at || 0).getTime();
            const t2 = new Date(b.messages?.[0]?.created_at || 0).getTime();
            return t2 - t1;
        })
        .filter((c) => {
            if (!search.trim()) return true;
            const partner = decoded?.user_id === c.buyer_id ? c.seller : c.buyer;
            const name = partner?.full_name || partner?.email || "";
            return name.toLowerCase().includes(search.toLowerCase());
        });

    return (
        <div className="flex flex-col h-full w-full bg-gradient-to-b from-slate-900 to-slate-950">

            {/* HEADER */}
            <div className="px-5 pt-5 pb-4 border-b border-slate-800/80">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
                        <MessageSquare className="w-5 h-5 text-indigo-400" />
                    </div>
                    <h2 className="font-bold text-xl text-white tracking-tight">{tr("Tin nhắn")}</h2>
                </div>

                {/* Search */}
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={tr("Tìm cuộc trò chuyện...")}
                        className="w-full bg-slate-800/60 border border-slate-700/50 rounded-xl pl-9 pr-4 py-2.5 text-sm text-gray-300 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition"
                    />
                </div>

                {/* TABS - chỉ admin thấy */}
                {decoded?.role === "admin" && (
                    <div className="flex mt-3 p-1 bg-slate-800/60 rounded-xl border border-slate-700/40">
                        <button
                            onClick={() => router.push("/chat?tab=direct")}
                            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200
                                ${activeTab === "direct"
                                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-900/50"
                                    : "text-slate-400 hover:text-white"
                                }`}
                        >
                            <MessageSquare className="w-3.5 h-3.5" />
                            {tr("Chat trực tiếp")}
                        </button>
                        <button
                            onClick={() => router.push("/chat?tab=follow")}
                            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200
                                ${activeTab === "follow"
                                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-900/50"
                                    : "text-slate-400 hover:text-white"
                                }`}
                        >
                            <Users className="w-3.5 h-3.5" />
                            {tr("Theo dõi")}
                        </button>
                    </div>
                )}
            </div>

            {/* DANH SÁCH */}
            <div className="flex-1 overflow-y-auto py-2 space-y-0.5 px-2">
                {sorted?.length === 0 && (
                    <div className="text-center text-slate-500 text-sm py-12 px-4">
                        <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        {tr("Không có hội thoại nào.")}
                    </div>
                )}

                {sorted?.map((c) => {
                    const partner = decoded?.user_id === c.buyer_id ? c.seller : c.buyer;
                    const name = partner?.full_name || partner?.email?.split("@")[0] || tr("Người dùng");
                    const lastMsg = c.messages?.[0];
                    const isActive = pathname.includes(c.id);
                    const isUnread = lastMsg && !lastMsg.is_read && lastMsg.sender_id !== decoded?.user_id;

                    return (
                        <div
                            key={c.id}
                            className={`rounded-xl transition-all duration-200 overflow-hidden
                                ${isActive
                                    ? "bg-indigo-600/15 border border-indigo-500/30 shadow-[0_0_12px_rgba(99,102,241,0.15)]"
                                    : "hover:bg-slate-800/60 border border-transparent"
                                }
                            `}
                        >
                            {/* Click mở chat */}
                            <div
                                onClick={() => { 
                                    const query = activeTab === "follow" ? "?tab=follow" : "";
                                    router.push(`/chat/${c.id}${query}`); 
                                    onClose?.(); 
                                }}
                                className="flex gap-3 p-3 cursor-pointer"
                            >
                                <div className="relative">
                                    <Avatar name={name} id={partner?.user_id || name} />
                                    {isUnread && (
                                        <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-blue-500 rounded-full border-2 border-slate-900 animate-pulse" />
                                    )}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-baseline">
                                        <p className={`font-semibold truncate text-sm ${isUnread ? "text-white" : "text-gray-200"}`}>
                                            {name}
                                        </p>
                                        {lastMsg && (
                                            <p className="text-[11px] text-slate-500 ml-2 flex-shrink-0">
                                                {formatShortTime(lastMsg.created_at)}
                                            </p>
                                        )}
                                    </div>
                                    <p className={`text-xs truncate mt-0.5 ${isUnread ? "text-gray-300 font-medium" : "text-slate-500"}`}>
                                        {lastMsg?.content ? chatText(lastMsg.content) : tr("Bắt đầu cuộc trò chuyện...")}
                                    </p>
                                </div>
                            </div>

                            {/* Nút Join / Leave (tab follow) */}
                            {activeTab === "follow" && decoded?.role === "admin" && (
                                <div className="px-3 pb-3">
                                    {!c.admin_joined ? (
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); handleJoin(c.id); }}
                                            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-purple-600/80 hover:bg-purple-600 border border-purple-500/50 rounded-lg text-white transition cursor-pointer"
                                        >
                                            <LogIn className="w-3.5 h-3.5" /> {tr("Tham gia cuộc trò chuyện")}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleLeave(c.id); }}
                                            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-700/80 hover:bg-slate-700 border border-slate-600/50 rounded-lg text-slate-300 transition"
                                        >
                                            <LogOut className="w-3.5 h-3.5" /> {tr("Rời khỏi cuộc trò chuyện")}
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
