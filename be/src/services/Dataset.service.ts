import { Prisma } from "@prisma/client";
import { UserPayload } from "../middleware/VerifyToken";
import prisma from "../utils/prisma";
import { deleteDatasetFiles } from "../utils/uploadFiles";
import { badRequest, conflict, forbidden, notFound, optionalString, requireString } from "../utils/httpError";

// Không trả thông tin ngân hàng của seller ở bất kỳ API dataset nào
const listInclude = {
  seller: { select: { user_id: true, full_name: true } },
  category: true,
  tags: true,
  reviews: { include: { buyer: { select: { full_name: true } } } },
  _count: { select: { orders: { where: { status: "completed" } } } }, // số lượt mua thật
} satisfies Prisma.DatasetInclude;

const parsePrice = (value: unknown, field: string, integer: boolean) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return 0;
  const n = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000_000 || (integer && !Number.isInteger(n))) {
    throw badRequest(`${field} phải là ${integer ? "số nguyên" : "số"} không âm`);
  }
  return n;
};

// Chỉ các field này được lấy từ client. seller_id và đường dẫn file do server quyết định.
export const parseDatasetInput = (body: any, partial: boolean) => {
  const data: {
    title?: string;
    description?: string | null;
    category_id?: string;
    price_vnd?: number;
    price_eth?: number;
    is_active?: boolean;
  } = {};

  if (!partial || body?.title !== undefined) data.title = requireString(body?.title, "Tiêu đề", 200);
  if (!partial || body?.category_id !== undefined) {
    data.category_id = requireString(body?.category_id, "Danh mục", 100);
  }
  const description = optionalString(body?.description, "Mô tả", 5000);
  if (description !== undefined) data.description = description;
  const vnd = parsePrice(body?.price_vnd, "Giá NT$", true);
  if (vnd !== undefined) data.price_vnd = vnd;
  const eth = parsePrice(body?.price_eth, "Giá ETH", false);
  if (eth !== undefined) data.price_eth = eth;
  if (body?.is_active !== undefined) {
    if (![true, false, "true", "false"].includes(body.is_active)) throw badRequest("is_active không hợp lệ");
    data.is_active = body.is_active === true || body.is_active === "true";
  }
  return data;
};

type FileFields = {
  file_url?: string;
  thumbnail_url?: string | null;
  file_size_mb?: string | null;
  file_format?: string | null;
};

export const create = async (sellerId: string, body: any, files: FileFields) => {
  const input = parseDatasetInput(body, false);
  if (!files.file_url) throw badRequest("Thiếu file dữ liệu");

  return await prisma.dataset.create({
    data: {
      ...input,
      title: input.title!,
      category_id: input.category_id!,
      price_vnd: input.price_vnd ?? 0,
      price_eth: input.price_eth ?? 0,
      is_active: input.is_active ?? true,
      seller_id: sellerId,
      file_url: files.file_url,
      thumbnail_url: files.thumbnail_url ?? null,
      file_size_mb: files.file_size_mb ?? null,
      file_format: files.file_format ?? null,
    },
  });
};

// Admin thấy tất cả, seller chỉ thấy của mình
export const getAll = async (user: UserPayload) => {
  return await prisma.dataset.findMany({
    where: user.role === "admin" ? {} : { seller_id: user.user_id },
    include: {
      ...listInclude,
      seller: { select: { user_id: true, full_name: true, email: true } },
    },
    orderBy: { created_at: "desc" },
  });
};

export const getAllActive = async () => {
  return await prisma.dataset.findMany({ where: { is_active: true }, include: listInclude });
};

export const getById = async (id: string) => {
  return await prisma.dataset.findUnique({ where: { dataset_id: id }, include: listInclude });
};

/** Admin, chủ dataset, hoặc người đã mua */
export const hasFullAccess = async (
  dataset: { dataset_id: string; seller_id: string },
  user?: UserPayload,
) => {
  if (!user) return false;
  if (user.role === "admin" || dataset.seller_id === user.user_id) return true;
  const order = await prisma.order.findFirst({
    where: { buyer_id: user.user_id, dataset_id: dataset.dataset_id, status: "completed" },
  });
  return !!order;
};

const visibleTo = (user?: UserPayload): Prisma.DatasetWhereInput => {
  if (user?.role === "admin") return {};
  return user ? { OR: [{ is_active: true }, { seller_id: user.user_id }] } : { is_active: true };
};

export const getBySellerId = async (sellerId: string, user?: UserPayload) => {
  return await prisma.dataset.findMany({
    where: { AND: [{ seller_id: sellerId }, visibleTo(user)] },
    include: listInclude,
    orderBy: { created_at: "desc" },
  });
};

export const getBySellerName = async (sellerName: string, user?: UserPayload) => {
  return await prisma.dataset.findMany({
    where: { AND: [{ seller: { full_name: { contains: sellerName, mode: "insensitive" } } }, visibleTo(user)] },
    include: listInclude,
    orderBy: { created_at: "desc" },
  });
};

const findOwned = async (id: string, user: UserPayload) => {
  const dataset = await prisma.dataset.findUnique({
    where: { dataset_id: id },
    include: { _count: { select: { orders: true, reviews: true } } },
  });
  if (!dataset) throw notFound("Dataset not found");
  if (user.role !== "admin" && dataset.seller_id !== user.user_id) {
    throw forbidden("Forbidden: bạn không phải owner dataset này");
  }
  return dataset;
};

// ✏️ Update dataset (seller chỉ update dataset của mình, admin update tất cả)
export const update = async (id: string, user: UserPayload, body: any, files: FileFields) => {
  const before = await findOwned(id, user);
  const updated = await prisma.dataset.update({
    where: { dataset_id: id },
    data: { ...parseDatasetInput(body, true), ...files },
  });
  await deleteDatasetFiles([
    files.file_url ? before.file_url : null,
    files.thumbnail_url ? before.thumbnail_url : null,
  ]);
  return updated;
};

// 🗑 Xoá dataset: đã có người mua thì chỉ được ẩn
export const remove = async (id: string, user: UserPayload) => {
  const dataset = await findOwned(id, user);
  if (dataset._count.orders > 0 || dataset._count.reviews > 0) {
    throw conflict("Dataset đã có đơn hàng, không thể xoá. Hãy chuyển sang trạng thái ẩn.");
  }
  const deleted = await prisma.dataset.delete({ where: { dataset_id: id } });
  await deleteDatasetFiles([deleted.file_url, deleted.thumbnail_url]);
  return deleted;
};
