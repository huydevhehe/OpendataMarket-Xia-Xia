"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { joinConversation, leaveConversation } from "@/services/chatService";

export const useJoinLeave = (token: string, conversationId: string) => {
  const queryClient = useQueryClient();

  // ============== JOIN ==============
  const join = useMutation({
    mutationFn: () => joinConversation(token, conversationId),

    onSuccess: () => {
      console.log("ADMIN JOINED — REFRESH DATA");

      // 1) Danh sách follow
      queryClient.invalidateQueries({
        queryKey: ["admin_follow_conversations"],
      });

      // 2) Tin nhắn của đoạn chat
      queryClient.invalidateQueries({
        queryKey: ["messages", conversationId],
      });

      // 3) Header conversation
      queryClient.invalidateQueries({
        queryKey: ["conversation_detail", conversationId],
      });

      // 4) Sidebar
      queryClient.invalidateQueries({
        queryKey: ["chat_conversations"],
      });
    },
  });

  // ============== LEAVE ==============
  const leave = useMutation({
    mutationFn: () => leaveConversation(token, conversationId),

    onSuccess: () => {
      console.log("ADMIN LEFT — REFRESH DATA");

      queryClient.invalidateQueries({
        queryKey: ["admin_follow_conversations"],
      });

      queryClient.invalidateQueries({
        queryKey: ["messages", conversationId],
      });

      queryClient.invalidateQueries({
        queryKey: ["conversation_detail", conversationId],
      });

      queryClient.invalidateQueries({
        queryKey: ["chat_conversations"],
      });
    },
  });

  return { join, leave };
};
