import { Response } from "express";
import * as chatService from "../services/chat.service";
import { AuthRequest } from "../middleware/VerifyToken";
import { sendError } from "../utils/httpError";

const handle =
  (status: number, action: (req: AuthRequest) => Promise<object>) => async (req: AuthRequest, res: Response) => {
    try {
      res.status(status).json({ success: true, ...(await action(req)) });
    } catch (err) {
      sendError(res, err, "message");
    }
  };

const io = (req: AuthRequest) => (req as any).io;

// 🧩 Tạo hoặc lấy conversation
export const createConversation = handle(201, async (req) => ({
  data: await chatService.createOrGetConversation(req.user!.user_id, req.body?.seller_id),
}));

// 📋 Lấy danh sách conversation của user
export const getConversations = handle(200, async (req) => ({
  data: await chatService.getUserConversations(req.user!.user_id, req.user!.role),
}));

// 💬 Gửi tin nhắn
export const sendMessage = handle(201, async (req) => ({
  data: await chatService.sendMessage(req.body?.conversation_id, req.user!, req.body?.content, io(req)),
}));

// 📨 Lấy tin nhắn
export const getMessages = handle(200, async (req) => {
  const { convo, messages } = await chatService.getMessages(req.params.id, req.user!);
  return {
    data: messages,
    // partner = người còn lại
    partnerInfo: req.user!.user_id === convo.buyer_id ? convo.seller : convo.buyer,
    conversationInfo: { buyer: convo.buyer, seller: convo.seller },
  };
});

// 🟦 Admin JOIN conversation
export const joinConversation = handle(200, async (req) => {
  await chatService.setAdminJoined(req.params.id, req.user!, true, io(req));
  return {};
});

// 🟥 Admin LEAVE conversation
export const leaveConversation = handle(200, async (req) => {
  await chatService.setAdminJoined(req.params.id, req.user!, false, io(req));
  return {};
});

// user → admin chat
export const getAdminConversation = handle(200, async (req) => ({
  data: await chatService.getOrCreateAdminChat(req.user!.user_id),
}));

export const markAsRead = handle(200, async (req) => ({
  data: await chatService.markAsRead(req.params.id, req.user!),
}));

export const getFollowConversations = handle(200, async () => ({
  data: await chatService.getFollowConversations(),
}));
