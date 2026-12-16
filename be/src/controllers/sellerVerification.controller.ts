// be/src/controllers/sellerVerification.controller.ts

import { Request, Response } from "express";
import { SellerVerificationService } from "../services/sellerVerification.service";
import { SellerVerificationStatus } from "@prisma/client";
import { AuthRequest } from "../middleware/VerifyToken";
import { API_PUBLIC_URL } from "../utils/env";
import { badRequest, notFound, optionalString, requireString, sendError } from "../utils/httpError";
import { SELLER_IMAGE_EXTENSIONS } from "../utils/uploadSeller";

// Chỉ nhận ảnh do chính user này upload qua server này
const sellerImageUrl = (value: unknown, field: string, userId: string) => {
  const url = requireString(value, field, 500);
  const prefix = `${API_PUBLIC_URL}/upload/seller/`;
  const name = url.slice(prefix.length);
  const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
  if (!url.startsWith(prefix) || !name.startsWith(`${userId}-`) || !/^[\w-]+\.\w+$/.test(name) || !SELLER_IMAGE_EXTENSIONS.includes(ext)) {
    throw badRequest(`${field} không hợp lệ, vui lòng tải ảnh lên lại`);
  }
  return url;
};

export class SellerVerificationController {
  // 🟢 Buyer tạo yêu cầu
  static async create(req: AuthRequest, res: Response) {
    try {
      const body = req.body ?? {};
      const required = [
        "full_name",
        "id_number",
        "bank_name",
        "bank_user_name",
        "bank_account",
        "front_image_url",
        "back_image_url",
      ];
      if (required.some((key) => !body[key])) {
        throw badRequest("請完整填寫所有必要之賣家申請欄位與證件照片。");
      }

      const id_number = requireString(body.id_number, "id_number", 20).toUpperCase();
      if (!/^[A-Z][0-9]{9}$/.test(id_number)) {
        throw badRequest("身分證字號或居留證號格式錯誤 (需為1碼大寫英文字母 + 9碼數字，例如：A123456789)。");
      }

      const verification = await SellerVerificationService.createRequest({
        userId: req.user!.user_id,
        full_name: requireString(body.full_name, "full_name", 100),
        phone_number: optionalString(body.phone_number, "phone_number", 30) ?? undefined,
        id_number,
        bank_name: requireString(body.bank_name, "bank_name", 100),
        bank_user_name: requireString(body.bank_user_name, "bank_user_name", 100),
        bank_account: requireString(body.bank_account, "bank_account", 50),
        shop_description: optionalString(body.shop_description, "shop_description", 2000) ?? undefined,
        front_image_url: sellerImageUrl(body.front_image_url, "front_image_url", req.user!.user_id),
        back_image_url: sellerImageUrl(body.back_image_url, "back_image_url", req.user!.user_id),
      });

      return res.status(201).json(verification);
    } catch (err) {
      return sendError(res, err, "message");
    }
  }

  // 🟢 Buyer xem request mới nhất của chính mình
  static async getMyLatest(req: AuthRequest, res: Response) {
    try {
      const latest = await SellerVerificationService.getLatestRequestByUser(req.user!.user_id);
      if (!latest) throw notFound("Bạn chưa có yêu cầu Seller nào.");
      return res.json(latest);
    } catch (err) {
      return sendError(res, err, "message");
    }
  }

  // 🟢 Admin: xem tất cả yêu cầu
  static async getAll(_req: Request, res: Response) {
    try {
      return res.json(await SellerVerificationService.getAllRequests());
    } catch (err) {
      return sendError(res, err, "message");
    }
  }

  // 🟢 Admin: approve yêu cầu
  static async approve(req: Request, res: Response) {
    try {
      return res.json(
        await SellerVerificationService.updateStatus({
          id: req.params.id,
          status: SellerVerificationStatus.APPROVED,
        }),
      );
    } catch (err) {
      return sendError(res, err, "message");
    }
  }

  // 🟢 Admin: reject yêu cầu (kèm lý do)
  static async reject(req: Request, res: Response) {
    try {
      const admin_note = requireString(req.body?.admin_note, "Lý do từ chối", 1000);
      return res.json(
        await SellerVerificationService.updateStatus({
          id: req.params.id,
          status: SellerVerificationStatus.REJECTED,
          admin_note,
        }),
      );
    } catch (err) {
      return sendError(res, err, "message");
    }
  }
}
