// Lấy thông báo lỗi do backend trả về (axios hoặc body JSON), nếu không có thì dùng câu mặc định
export function apiError(err: unknown, fallback: string): string {
    const data = (err as any)?.response?.data ?? err;
    return data?.error || data?.message || fallback;
}
