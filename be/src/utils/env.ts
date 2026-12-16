import "dotenv/config";

if (!process.env.JWT_SECRET) {
  throw new Error("Thiếu JWT_SECRET. Hãy tạo file be/.env (xem be/.env.example).");
}
if (!process.env.DATABASE_URL) {
  throw new Error("Thiếu DATABASE_URL. Hãy tạo file be/.env (xem be/.env.example).");
}

export const JWT_SECRET: string = process.env.JWT_SECRET;
export const API_PUBLIC_URL = process.env.API_PUBLIC_URL || "http://localhost:3001";
