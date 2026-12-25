"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import io, { Socket } from "socket.io-client";
import { decodeToken } from "@/lib/decodeToken";
import { mergeMessage } from "@/lib/chatMessages";
import LoadError from "@/components/LoadError";
import ChatHeader from "../components/ChatHeader";
import MessageList from "../components/MessageList";
import ChatInput from "../components/ChatInput";

interface Message {
    id: string;
    sender_id: string;
    conversation_id: string;
    content: string;
    created_at: string;
    is_pending?: boolean;
}

export default function ChatPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const { id: conversationId } = useParams<{ id: string }>();

    const [socket, setSocket] = useState<Socket | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [isSending, setIsSending] = useState(false);

    const [currentUserId, setCurrentUserId] = useState<string | null>(null);

    // --- THÊM MỚI (Tên buyer / seller cho header + message list)
    const [buyerName, setBuyerName] = useState("");
    const [sellerName, setSellerName] = useState("");
    const [buyerId, setBuyerId] = useState("");
    const [sellerId, setSellerId] = useState("");

    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<unknown>(null);

    const token =
        getToken();

    // ==========================
    // FETCH MESSAGES + PARTNER INFO
    // ==========================
    const fetchMessages = useCallback(async () => {
        if (!token || !conversationId) return;

        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await fetch(
                `${API_BASE}/chat/conversations/${conversationId}/messages`,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const json = await res.json();
            if (json.success) {
                setMessages(json.data || []);

                const decoded = decodeToken(token);
                setCurrentUserId(decoded?.user_id || null);

                // --- THÊM MỚI: lấy buyer / seller từ conversationInfo ---
                const convo = json.conversationInfo;
                if (convo) {
                    setBuyerName(convo.buyer?.full_name || tr("Buyer"));
                    setSellerName(convo.seller?.full_name || tr("Seller"));
                    setBuyerId(convo.buyer?.user_id || "");
                    setSellerId(convo.seller?.user_id || "");
                }
            } else {
                setLoadError(json);
            }
        } catch (err) {
            console.error("❌ Lỗi tải tin nhắn:", err);
            setLoadError(err);
        } finally {
            setIsLoading(false);
        }
    }, [conversationId, token]);

    // ==========================
    // SOCKET SETUP
    // ==========================
    useEffect(() => {
        if (!token || !conversationId) {
            window.location.href = "/login";
            return;
        }

        fetchMessages();

        const s = io(API_BASE, {
            auth: { token },
            transports: ["websocket"],
        });
        setSocket(s);

        const handleReceiveMessage = (msg: Message) => {
            if (msg.conversation_id === conversationId) {
                setMessages((prev) => mergeMessage(prev, msg));
            }
        };

        const handleMessageSent = (msg: Message) => {
            if (msg.conversation_id === conversationId) {
                setMessages((prev) => mergeMessage(prev, msg));
                setIsSending(false);
            }
        };

        s.on("receive_message", handleReceiveMessage);
        s.on("message_sent", handleMessageSent);

        return () => {
            s.off("receive_message", handleReceiveMessage);
            s.off("message_sent", handleMessageSent);
            s.disconnect();
        };
    }, [conversationId, fetchMessages, token]);

    // ==========================
    // SEND MESSAGE
    // ==========================
    const sendMessage = () => {
        const content = input.trim();
        if (!content || !socket || !currentUserId) return;

        setIsSending(true);

        const tempId = Date.now().toString();
        const pendingMessage: Message = {
            id: tempId,
            conversation_id: conversationId,
            sender_id: currentUserId,
            content,
            created_at: new Date().toISOString(),
            is_pending: true,
        };

        setMessages((prev) => [...prev, pendingMessage]);
        socket.emit("send_message", { conversation_id: conversationId, content });
        setInput("");
    };

    // ==========================
    // RENDER
    // ==========================
    return (
        <div className="flex flex-col flex-1 bg-slate-950 text-white h-full max-h-screen">

            {/* ---- TRUYỀN ĐÚNG DỮ LIỆU VÀO HEADER ---- */}
            <ChatHeader
                partnerName={`${buyerName} ↔ ${sellerName}`}
                partnerFullName={`${buyerName} ↔ ${sellerName}`}
            />

            {/* ---- DANH SÁCH TIN NHẮN ---- */}
            {!!loadError && <LoadError error={loadError} onRetry={fetchMessages} />}
            <MessageList
                messages={messages}
                currentUserId={currentUserId}
                isLoading={isLoading}
            />

            {/* ---- INPUT ---- */}
            <ChatInput
                input={input}
                setInput={setInput}
                sendMessage={sendMessage}
                isSending={isSending}
            />
        </div>
    );
}
