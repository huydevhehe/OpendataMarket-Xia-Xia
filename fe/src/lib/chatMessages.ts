import { tr } from "@/lib/i18n";
interface ChatMessage {
  id: string;
  content: string;
  is_pending?: boolean;
}

/**
 * Thêm tin vào khung chat. Backend báo cùng một tin qua hai sự kiện (receive_message và message_sent)
 * nên tin đã có thì bỏ qua; tin đang chờ gửi cùng nội dung thì được thay bằng tin thật.
 */
export function mergeMessage<T extends ChatMessage>(list: T[], incoming: T): T[] {
  if (list.some((m) => m.id === incoming.id)) return list;
  const pending = list.findIndex((m) => m.is_pending && m.content === incoming.content);
  if (pending < 0) return [...list, incoming];
  return list.map((m, i) => (i === pending ? incoming : m));
}

/** Tin do hệ thống chèn khi admin vào, rời cuộc trò chuyện. Tin người dùng tự gõ thì giữ nguyên. */
const SYSTEM_MESSAGES = ["Admin đã tham gia cuộc trò chuyện", "Admin đã rời cuộc trò chuyện"];
export const chatText = (content: string) => (SYSTEM_MESSAGES.includes(content) ? tr(content) : content);
