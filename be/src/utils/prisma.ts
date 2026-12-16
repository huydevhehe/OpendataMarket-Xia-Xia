import { PrismaClient } from "@prisma/client";

// Một client dùng chung cho toàn app, tránh mỗi file mở một pool kết nối riêng.
const prisma = new PrismaClient();

export default prisma;
