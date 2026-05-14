"use client";

import { useQuery } from "@tanstack/react-query";
import { getConversations } from "@/services/chatService";

export const useConversations = (token: string) => {
  return useQuery({
    queryKey: ["chat_conversations", token],

    queryFn: () => getConversations(token),
    enabled: !!token,
    staleTime: 5000,
  });
};
