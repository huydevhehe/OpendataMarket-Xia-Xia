import express from "express";
import fs from "fs";
import path from "path";
import { AuthRequest, verifyToken } from "../middleware/VerifyToken";
import prisma from "../utils/prisma";
import { SELLER_IMAGE_DIR } from "../utils/uploadSeller";
import { sendError, notFound } from "../utils/httpError";

const router = express.Router();

// Ảnh giấy tờ tuỳ thân: chỉ admin hoặc chính chủ hồ sơ được xem
router.get("/:filename", verifyToken, async (req: AuthRequest, res) => {
  try {
    const filename = path.basename(req.params.filename);
    const filePath = path.join(SELLER_IMAGE_DIR, filename);
    if (!fs.existsSync(filePath)) throw notFound("Không tìm thấy ảnh");

    if (req.user!.role !== "admin") {
      const suffix = `/upload/seller/${filename}`;
      const own = await prisma.sellerVerification.findFirst({
        where: {
          user_id: req.user!.user_id,
          OR: [{ front_image_url: { endsWith: suffix } }, { back_image_url: { endsWith: suffix } }],
        },
      });
      if (!own) throw notFound("Không tìm thấy ảnh");
    }

    res.sendFile(filePath);
  } catch (err) {
    sendError(res, err, "message");
  }
});

export default router;
