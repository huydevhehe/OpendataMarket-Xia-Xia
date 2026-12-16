import { UserPayload } from "../middleware/VerifyToken";
import prisma from "../utils/prisma";
import { badRequest, forbidden, notFound, requireString } from "../utils/httpError";

const publicUser = { select: { user_id: true, full_name: true, email: true, role: true } };
const senderSelect = { select: { user_id: true, full_name: true, role: true } };

export const userRoom = (userId: string) => `user:${userId}`;
export const ADMIN_ROOM = "admins";

/** Chỉ người trong hội thoại hoặc admin mới được đọc / gửi */
const loadConversation = async (conversationId: unknown, user: UserPayload) => {
  const convo = await prisma.conversation.findUnique({
    where: { id: requireString(conversationId, "conversation_id", 100) },
    include: { buyer: publicUser, seller: publicUser },
  });
  if (!convo) throw notFound("Conversation not found");
  if (user.role !== "admin" && convo.buyer_id !== user.user_id && convo.seller_id !== user.user_id) {
    throw forbidden("Bạn không thuộc cuộc trò chuyện này");
  }
  return convo;
};

const broadcast = (io: any, convo: { buyer_id: string; seller_id: string }, message: unknown) => {
  io?.to([userRoom(convo.buyer_id), userRoom(convo.seller_id), ADMIN_ROOM]).emit("receive_message", message);
};

const findOrCreate = async (buyerId: string, sellerId: string) => {
  const convo = await prisma.conversation.findFirst({ where: { buyer_id: buyerId, seller_id: sellerId } });
  return convo ?? (await prisma.conversation.create({ data: { buyer_id: buyerId, seller_id: sellerId } }));
};

// 🧩 Tạo hoặc lấy conversation buyer ↔ seller
export const createOrGetConversation = async (buyerId: string, sellerId: unknown) => {
  const id = requireString(sellerId, "seller_id", 100);
  const seller = await prisma.user.findUnique({ where: { user_id: id } });
  if (!seller || seller.role === "buyer") throw notFound("Seller không tồn tại");
  if (id === buyerId) throw badRequest("Không thể tự chat với chính mình");
  return findOrCreate(buyerId, id);
};

// Lấy danh sách conversation theo user + role
export const getUserConversations = async (userId: string, role: string) => {
  const mine = { OR: [{ buyer_id: userId }, { seller_id: userId }] };
  return prisma.conversation.findMany({
    // Admin → chỉ lấy các hội thoại có admin tham gia (tab direct)
    where: role === "admin" ? { AND: [mine, { OR: [{ buyer: { role: "admin" } }, { seller: { role: "admin" } }] }] } : mine,
    include: {
      buyer: publicUser,
      seller: publicUser,
      messages: { orderBy: { created_at: "desc" }, take: 1 },
    },
    orderBy: { updated_at: "desc" },
  });
};

// 💬 Gửi tin nhắn (dùng chung cho REST và socket)
export const sendMessage = async (conversationId: unknown, user: UserPayload, content: unknown, io?: any) => {
  const convo = await loadConversation(conversationId, user);
  const text = requireString(content, "Nội dung", 4000);

  const message = await prisma.message.create({
    data: { conversation_id: convo.id, sender_id: user.user_id, content: text },
    include: { sender: senderSelect },
  });
  await prisma.conversation.update({ where: { id: convo.id }, data: { updated_at: new Date() } });

  broadcast(io, convo, message);
  return message;
};

export const getMessages = async (conversationId: string, user: UserPayload) => {
  const convo = await loadConversation(conversationId, user);
  const messages = await prisma.message.findMany({
    where: { conversation_id: convo.id },
    orderBy: { created_at: "asc" },
    include: { sender: senderSelect },
  });
  return { convo, messages };
};

// 🟦 Admin JOIN / 🟥 LEAVE chat
export const setAdminJoined = async (conversationId: string, admin: UserPayload, joined: boolean, io?: any) => {
  const convo = await loadConversation(conversationId, admin);
  await prisma.conversation.update({ where: { id: convo.id }, data: { admin_joined: joined } });
  await sendMessage(
    convo.id,
    admin,
    joined ? "Admin đã tham gia cuộc trò chuyện" : "Admin đã rời cuộc trò chuyện",
    io,
  );
  return convo;
};

// 🟨 Chat user → admin
export const getOrCreateAdminChat = async (userId: string) => {
  const admin = await prisma.user.findFirst({ where: { role: "admin", is_active: true }, orderBy: { created_at: "asc" } });
  if (!admin) throw notFound("Admin not found");
  return findOrCreate(userId, admin.user_id);
};

export const markAsRead = async (messageId: string, user: UserPayload) => {
  const msg = await prisma.message.findUnique({ where: { id: messageId } });
  if (!msg) throw notFound("Message not found");
  await loadConversation(msg.conversation_id, user);

  // Không đánh dấu tin nhắn của chính mình
  if (msg.sender_id === user.user_id || msg.is_read) return msg;

  return prisma.message.update({ where: { id: messageId }, data: { is_read: true } });
};

export const getFollowConversations = async () => {
  return prisma.conversation.findMany({
    // CHỈ LẤY BUYER ↔ SELLER
    where: { buyer: { role: "buyer" }, seller: { role: "seller" } },
    include: {
      buyer: publicUser,
      seller: publicUser,
      messages: { orderBy: { created_at: "desc" }, take: 1 },
    },
    orderBy: { updated_at: "desc" },
  });
};
