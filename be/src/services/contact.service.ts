import prisma from "../utils/prisma";
import { badRequest, notFound, requireString } from "../utils/httpError";

const parseEmail = (value: unknown) => {
  const email = requireString(value, "Email", 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest("Email không hợp lệ");
  return email;
};

export const createMessage = (body: any) =>
  prisma.contactMessage.create({
    data: {
      name: requireString(body?.name, "Họ và tên", 100),
      email: parseEmail(body?.email),
      message: requireString(body?.message, "Nội dung", 4000),
    },
  });

// Đăng ký nhận tin: cùng một email bấm nhiều lần chỉ lưu một dòng
export const subscribe = async (body: any) => {
  const email = parseEmail(body?.email);
  const existed = await prisma.contactMessage.findFirst({ where: { kind: "newsletter", email } });
  return existed ?? prisma.contactMessage.create({ data: { kind: "newsletter", email } });
};

export const getAll = () => prisma.contactMessage.findMany({ orderBy: { created_at: "desc" }, take: 500 });

export const setHandled = async (id: string, handled: unknown) => {
  if (typeof handled !== "boolean") throw badRequest("Trạng thái không hợp lệ");
  const updated = await prisma.contactMessage.updateMany({ where: { id }, data: { handled } });
  if (!updated.count) throw notFound("Không tìm thấy tin nhắn");
  return prisma.contactMessage.findUniqueOrThrow({ where: { id } });
};
