// services/user.service.ts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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

// Lấy tất cả user (ẩn mật khẩu)
export const getAll = async () => {
  return await prisma.user.findMany({
    select: userSelectSafe,
  });
};

// Lấy user theo user_id (ẩn mật khẩu)
export const getById = async (id: string) => {
  return await prisma.user.findUnique({
    where: { user_id: id },
    select: userSelectSafe,
  });
};

// Tạo user mới
export const create = async (data: any) => {
  return await prisma.user.create({
    data,
    select: userSelectSafe,
  });
};

// Cập nhật user theo user_id
export const update = async (id: string, data: any) => {
  return await prisma.user.update({
    where: { user_id: id },
    data,
    select: userSelectSafe,
  });
};

// Xóa user theo user_id
export const remove = async (id: string) => {
  return await prisma.user.delete({
    where: { user_id: id }, // 🔑 sửa lại theo schema
  });
};
