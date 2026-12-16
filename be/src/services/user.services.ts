// services/user.service.ts
import bcrypt from "bcrypt";
import { Prisma, Role } from "@prisma/client";
import prisma from "../utils/prisma";
import { badRequest, conflict, forbidden, notFound, optionalString, requireString } from "../utils/httpError";

const userSelectSafe = {
  user_id: true,
  wallet_address: true,
  email: true,
  full_name: true,
  phone_number: true,
  bank_user_name: true,
  bank_account: true,
  bank_name: true,
  role: true,
  is_active: true,
  created_at: true,
  updated_at: true,
};

// Chỉ những field này được phép ghi từ client. Không bao giờ truyền req.body thẳng vào Prisma.
const PROFILE_FIELDS = ["full_name", "phone_number", "bank_user_name", "bank_account", "bank_name"] as const;

const pickProfile = (body: any) => {
  const data: Record<string, any> = {};
  for (const key of PROFILE_FIELDS) {
    const value = optionalString(body?.[key], key, 100);
    if (value !== undefined) data[key] = value;
  }
  return data;
};

const parseEmail = (value: unknown) => {
  const email = requireString(value, "Email", 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest("Email không hợp lệ");
  return email;
};

const parseRole = (value: unknown): Role => {
  if (value !== "buyer" && value !== "seller" && value !== "admin") throw badRequest("Vai trò không hợp lệ");
  return value;
};

const parsePassword = async (value: unknown) => {
  if (typeof value !== "string" || value.length < 6) throw badRequest("Mật khẩu phải có ít nhất 6 ký tự");
  return bcrypt.hash(value, 10);
};

// Lấy tất cả user (ẩn mật khẩu)
export const getAll = async () => {
  return await prisma.user.findMany({
    select: userSelectSafe,
    orderBy: { created_at: "desc" },
  });
};

// Lấy user theo user_id (ẩn mật khẩu)
export const getById = async (id: string) => {
  return await prisma.user.findUnique({
    where: { user_id: id },
    select: userSelectSafe,
  });
};

// Admin tạo user mới
export const create = async (body: any) => {
  return await prisma.user.create({
    data: {
      ...pickProfile(body),
      email: parseEmail(body?.email),
      password: await parsePassword(body?.password),
      role: body?.role === undefined ? "buyer" : parseRole(body.role),
      wallet: { create: {} },
    },
    select: userSelectSafe,
  });
};

// Người dùng tự sửa hồ sơ: chỉ thông tin cá nhân
export const updateProfile = async (id: string, body: any) => {
  return await prisma.user.update({
    where: { user_id: id },
    data: pickProfile(body),
    select: userSelectSafe,
  });
};

// Admin sửa user
export const adminUpdate = async (id: string, body: any, adminId: string) => {
  const target = await prisma.user.findUnique({ where: { user_id: id } });
  if (!target) throw notFound("Không tìm thấy người dùng");

  const data: Prisma.UserUpdateInput = pickProfile(body);
  if (body?.email !== undefined) data.email = parseEmail(body.email);
  if (body?.wallet_address !== undefined) {
    data.wallet_address = optionalString(body.wallet_address, "wallet_address", 100);
  }
  if (body?.password !== undefined && body.password !== "") data.password = await parsePassword(body.password);
  if (body?.role !== undefined) data.role = parseRole(body.role);
  if (body?.is_active !== undefined) {
    if (typeof body.is_active !== "boolean") throw badRequest("is_active phải là true hoặc false");
    data.is_active = body.is_active;
  }

  const losesAdmin = target.role === "admin" && ((data.role && data.role !== "admin") || data.is_active === false);
  if (losesAdmin && id === adminId) throw forbidden("Không thể tự hạ quyền hoặc tự khoá tài khoản của mình");

  return await prisma.user.update({ where: { user_id: id }, data, select: userSelectSafe });
};

// Admin xoá user: chỉ xoá được tài khoản chưa phát sinh dữ liệu
export const remove = async (id: string, adminId: string) => {
  if (id === adminId) throw forbidden("Không thể tự xoá tài khoản của mình");

  const user = await prisma.user.findUnique({
    where: { user_id: id },
    include: {
      wallet: { include: { _count: { select: { transactions: true } } } },
      _count: {
        select: {
          datasets: true,
          orders: true,
          reviews: true,
          buyerConversations: true,
          sellerConversations: true,
          sentMessages: true,
          sellerVerifications: true,
          escrowAsBuyer: true,
          escrowAsSeller: true,
          withdrawRequests: true,
          approvedWithdrawRequests: true,
          wallet_deposits: true,
          complaints_as_buyer: true,
          complaints_as_seller: true,
        },
      },
    },
  });
  if (!user) throw notFound("Không tìm thấy người dùng");

  const hasMoney = !!user.wallet && (user.wallet.balance !== 0 || user.wallet.pending_balance !== 0);
  const hasHistory = Object.values(user._count).some((n) => n > 0) || !!user.wallet?._count.transactions;
  if (hasMoney || hasHistory) {
    throw conflict("Tài khoản đã có số dư hoặc lịch sử giao dịch, không thể xoá. Hãy khoá tài khoản thay vì xoá.");
  }

  return await prisma.user.delete({ where: { user_id: id }, select: userSelectSafe });
};
