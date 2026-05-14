"use client";

import { useQuery } from "@tanstack/react-query";
import { getFollowConversations } from "@/services/chatService";

export const useAdminFollow = (token: string) => {
  return useQuery({
    queryKey: ["admin_follow_conversations", token],

    queryFn: () => getFollowConversations(token),
    enabled: !!token,
    staleTime: 5000,
  });
};
