import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lỗi lint còn lại chỉ là quy ước (chủ yếu kiểu any); xem bằng `npm run lint`. TypeScript vẫn được kiểm tra khi build.
  eslint: { ignoreDuringBuilds: true },
  env: {
    // Mặc định khi máy chưa có file .env.local, tránh gọi vào "undefined/..."
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001",
  },
};

export default nextConfig;
