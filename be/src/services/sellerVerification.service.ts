// be/src/services/sellerVerification.service.ts

import { SellerVerificationStatus, Role } from "@prisma/client";
import { runSellerVerificationAI, SellerVerificationAIResult } from "./sellerVerificationAi.service";

import prisma from "../utils/prisma";
import { deleteSellerImages } from "../utils/uploadFiles";
import { conflict, notFound } from "../utils/httpError";

const userSelect = { select: { user_id: true, email: true, full_name: true } };

export class SellerVerificationService {
  // 🟢 Buyer: tạo request mới (gọi AI + lưu vào DB)
  static async createRequest(params: {
    userId: string;
    full_name: string;
    phone_number?: string;
    id_number: string;
    bank_name: string;
    bank_user_name: string;
    bank_account: string;
    shop_description?: string;
    front_image_url: string;
    back_image_url: string;
  }) {
    const pending = () =>
      prisma.sellerVerification.findFirst({
        where: { user_id: params.userId, status: SellerVerificationStatus.PENDING },
      });
    // Không cho tạo nếu đang có request PENDING
    const duplicate = () => conflict("Bạn đang có một yêu cầu Seller đang chờ xét duyệt.");
    if (await pending()) throw duplicate();

    // 🧠 Gọi AI đánh giá hồ sơ
    let aiResult: SellerVerificationAIResult | null = null;
    const { userId, ...form } = params;
    try {
      aiResult = await runSellerVerificationAI(form);
    } catch (err) {
      console.error("[SellerVerificationService] Lỗi khi gọi AI:", err);
    }
    // AI chạy lâu: kiểm tra lại để tránh 2 hồ sơ chờ duyệt
    if (await pending()) throw duplicate();

    return prisma.sellerVerification.create({
      data: {
        ...form,
        user_id: userId,
        phone_number: params.phone_number ?? null,
        shop_description: params.shop_description ?? null,
        status: SellerVerificationStatus.PENDING,
        ai_score: aiResult?.score ?? null,
        ai_analysis: aiResult?.analysis ?? null,
        // admin_note & reviewed_at để null, khi admin duyệt mới set
      },
    });
  }

  // 🟢 Buyer: lấy request mới nhất của mình (bất kể status)
  static async getLatestRequestByUser(userId: string) {
    return prisma.sellerVerification.findFirst({
      where: { user_id: userId },
      orderBy: { created_at: "desc" },
      include: { user: userSelect },
    });
  }

  // 🟢 Admin: lấy tất cả request
  static async getAllRequests() {
    return prisma.sellerVerification.findMany({
      orderBy: { created_at: "desc" },
      include: { user: userSelect },
    });
  }

  // 🟢 Admin: duyệt / từ chối, chỉ áp dụng cho hồ sơ đang PENDING
  static async updateStatus(params: { id: string; status: SellerVerificationStatus; admin_note?: string }) {
    const { id, status, admin_note } = params;

    const result = await prisma.$transaction(async (tx) => {
      const claimed = await tx.sellerVerification.updateMany({
        where: { id, status: SellerVerificationStatus.PENDING },
        data: { status, admin_note: admin_note ?? null, reviewed_at: new Date() },
      });
      const verification = await tx.sellerVerification.findUnique({ where: { id } });
      if (!verification) throw notFound("Yêu cầu không tồn tại");
      if (claimed.count !== 1) throw conflict("Yêu cầu này đã được xử lý trước đó");

      if (status === SellerVerificationStatus.APPROVED) {
        // Chỉ nâng buyer → seller, không đụng tới role admin
        await tx.user.updateMany({
          where: { user_id: verification.user_id, role: Role.buyer },
          data: { role: Role.seller },
        });
        // Chép thông tin ngân hàng để seller rút tiền được ngay
        await tx.user.update({
          where: { user_id: verification.user_id },
          data: {
            bank_name: verification.bank_name,
            bank_account: verification.bank_account,
            bank_user_name: verification.bank_user_name,
          },
        });
      }

      return verification;
    });

    // Hồ sơ bị từ chối phải nộp lại ảnh mới, không giữ ảnh giấy tờ cũ trên máy chủ
    if (status === SellerVerificationStatus.REJECTED) {
      await deleteSellerImages([result.front_image_url, result.back_image_url]);
    }
    return result;
  }
}
