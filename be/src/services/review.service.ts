import prisma from "../utils/prisma";
import { badRequest, optionalString, requireString } from "../utils/httpError";

const parseRating = (value: unknown) => {
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw badRequest("Rating phải từ 1 đến 5");
  return rating;
};

// Seller xem review trên các dataset của mình, admin xem tất cả
export const getForOwner = async (user: { user_id: string; role: string }) => {
  return await prisma.review.findMany({
    where: user.role === "admin" ? {} : { dataset: { seller_id: user.user_id } },
    include: {
      buyer: { select: { full_name: true } },
      dataset: { select: { title: true } },
    },
    orderBy: { created_at: "desc" },
  });
};

// Lấy review theo dataset
export const getByDataset = async (datasetId: string) => {
  return await prisma.review.findMany({
    where: { dataset_id: datasetId },
    include: {
      buyer: {
        select: { full_name: true }
      }
    },
    orderBy: { created_at: "desc" }
  });
};

// Lấy review theo id
export const getById = async (id: string) => {
  return await prisma.review.findUnique({
    where: { review_id: id }
  });
};

// Buyer tạo review
export const create = async (buyerId: string, data: any) => {
  const dataset_id = requireString(data?.dataset_id, "dataset_id", 100);
  const rating = parseRating(data?.rating);
  const comment = optionalString(data?.comment, "Nhận xét", 2000);

  // Buyer phải có order COMPLETED hoặc RELEASED
const order = await prisma.order.findFirst({
  where: {
    buyer_id: buyerId,
    dataset_id,
    status: { in: ["completed"] },
  },
});

  if (!order) {
    throw new Error("Bạn chưa mua dataset này, nên không thể đánh giá.");
  }

  // Không cho review hai lần cùng đơn hàng
  const existed = await prisma.review.findFirst({
    where: { order_id: order.order_id }
  });

  if (existed) {
    throw new Error("Bạn đã đánh giá đơn hàng này rồi.");
  }

  return await prisma.review.create({
    data: {
      buyer_id: buyerId,
      dataset_id,
      order_id: order.order_id,
      rating,
      comment
    }
  });
};

// Buyer sửa review
export const update = async (buyerId: string, reviewId: string, data: any) => {
  const review = await prisma.review.findUnique({
    where: { review_id: reviewId }
  });

  if (!review) throw new Error("Review không tồn tại");

  if (review.buyer_id !== buyerId) {
    throw new Error("Bạn không có quyền sửa review này");
  }

  return await prisma.review.update({
    where: { review_id: reviewId },
    data: {
      ...(data?.rating !== undefined ? { rating: parseRating(data.rating) } : {}),
      comment: optionalString(data?.comment, "Nhận xét", 2000),
    },
  });
};

// Buyer/Admin xoá review
export const remove = async (user: any, reviewId: string) => {
  const review = await prisma.review.findUnique({
    where: { review_id: reviewId }
  });

  if (!review) throw new Error("Review không tồn tại");

  // Admin xoá tất cả
  if (user.role === "admin") {
    return await prisma.review.delete({ where: { review_id: reviewId } });
  }

  // Buyer xoá của chính họ
  if (user.role === "buyer" && user.user_id === review.buyer_id) {
    return await prisma.review.delete({ where: { review_id: reviewId } });
  }

  throw new Error("Không có quyền xoá review");
};

// Seller trả lời review
export const reply = async (sellerId: string, reviewId: string, reply: string) => {
  const review = await prisma.review.findUnique({
    where: { review_id: reviewId }
  });

  if (!review) throw new Error("Review không tồn tại");

  const dataset = await prisma.dataset.findUnique({
    where: { dataset_id: review.dataset_id }
  });

  if (!dataset || dataset.seller_id !== sellerId) {
    throw new Error("Bạn không thể trả lời review này");
  }

  return await prisma.review.update({
    where: { review_id: reviewId },
    data: { reply: requireString(reply, "Nội dung trả lời", 2000) }
  });
};
