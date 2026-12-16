import { Response } from "express";
import { Prisma } from "@prisma/client";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const badRequest = (msg: string) => new HttpError(400, msg);
export const forbidden = (msg = "Không có quyền thực hiện thao tác này") => new HttpError(403, msg);
export const notFound = (msg = "Không tìm thấy dữ liệu") => new HttpError(404, msg);
export const conflict = (msg: string) => new HttpError(409, msg);

// Trả lỗi cho client mà không lộ message nội bộ của Prisma / stack trace.
export function sendError(res: Response, err: unknown, key: "error" | "message" = "error") {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ [key]: err.message });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") return res.status(404).json({ [key]: "Không tìm thấy dữ liệu" });
    if (err.code === "P2002") return res.status(409).json({ [key]: "Dữ liệu bị trùng (đã tồn tại)" });
    if (err.code === "P2003") return res.status(409).json({ [key]: "Dữ liệu đang được tham chiếu, không thể thực hiện" });
  }
  if (err instanceof Prisma.PrismaClientValidationError) {
    return res.status(400).json({ [key]: "Dữ liệu gửi lên không hợp lệ" });
  }
  // Hai thao tác cùng lúc trên một dòng dữ liệu (deadlock / write conflict)
  if ((err as any)?.code === "P2034" || String((err as any)?.message).includes("40P01")) {
    return res.status(409).json({ [key]: "Có thao tác khác đang xử lý dữ liệu này, vui lòng thử lại" });
  }
  console.error(err);
  return res.status(500).json({ [key]: "Lỗi server" });
}

export function toPositiveInt(value: unknown, field: string, max = 1_000_000_000): number {
  if (typeof value !== "number" && typeof value !== "string") throw badRequest(`${field} phải là số nguyên dương`);
  if (typeof value === "string" && !/^\d+$/.test(value.trim())) throw badRequest(`${field} phải là số nguyên dương`);
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) throw badRequest(`${field} phải là số nguyên dương`);
  if (n > max) throw badRequest(`${field} vượt quá giới hạn cho phép`);
  return n;
}

export function requireString(value: unknown, field: string, maxLen = 255): string {
  if (typeof value !== "string" || !value.trim()) throw badRequest(`${field} không được để trống`);
  const s = value.trim();
  if (s.length > maxLen) throw badRequest(`${field} quá dài (tối đa ${maxLen} ký tự)`);
  return s;
}

export function optionalString(value: unknown, field: string, maxLen = 2000): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw badRequest(`${field} không hợp lệ`);
  const s = value.trim();
  if (s.length > maxLen) throw badRequest(`${field} quá dài (tối đa ${maxLen} ký tự)`);
  return s || null;
}
