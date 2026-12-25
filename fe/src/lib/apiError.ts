import { tr } from "@/lib/i18n";

export const CONNECTION_ERROR = "Không kết nối được tới máy chủ. Vui lòng kiểm tra mạng rồi thử lại.";

/** Không nhận được phản hồi nào từ máy chủ (mất mạng, máy chủ tắt, sai địa chỉ) */
export function isConnectionError(err: unknown): boolean {
    const e = err as any;
    if (!e) return false;
    if (e.isAxiosError) return !e.response;
    return e.name === "TypeError" && /failed to fetch|networkerror|load failed|fetch failed/i.test(e.message || "");
}

// Lấy thông báo lỗi do backend trả về (axios hoặc body JSON), nếu không có thì dùng câu mặc định
export function apiError(err: unknown, fallback: string): string {
    if (isConnectionError(err)) return tr(CONNECTION_ERROR);
    const e = err as any;
    const data = e?.isAxiosError ? e.response?.data : e?.response?.data ?? e;
    const message = data?.error || data?.message;
    return typeof message === "string" ? tr(message) : fallback;
}
