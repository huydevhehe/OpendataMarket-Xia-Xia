// Địa chỉ backend: chỉ khai báo ở đây, đổi bằng biến NEXT_PUBLIC_API_URL khi build
export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001").replace(/\/+$/, "");

/** Ảnh do backend giữ. DB có thể lưu "/upload/..." hoặc cả địa chỉ đầy đủ của máy cũ, đều đổi về backend hiện tại. */
export function assetUrl(path?: string | null, fallback = "/placeholder.png"): string {
  if (!path) return fallback;
  const start = path.indexOf("/upload/");
  if (start >= 0) return `${API_BASE}${path.slice(start)}`;
  return /^https?:\/\//i.test(path) ? path : `${API_BASE}/${path.replace(/^\/+/, "")}`;
}
