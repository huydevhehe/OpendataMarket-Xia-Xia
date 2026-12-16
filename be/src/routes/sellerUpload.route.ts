import express from "express";
import fs from "fs";
import { isRealImage, uploadSellerImages } from "../utils/uploadSeller";
import { requireRole, verifyToken } from "../middleware/VerifyToken";
import { API_PUBLIC_URL } from "../utils/env";

const router = express.Router();

// 👉 ĐƯỜNG DẪN: /seller-upload + /images = /seller-upload/images
router.post("/images", verifyToken, requireRole(["buyer"]), uploadSellerImages, (req, res) => {
  const files = (req.files ?? {}) as { [field: string]: Express.Multer.File[] };
  const uploaded = Object.values(files).flat();

  const front = files["front_image"]?.[0];
  const back = files["back_image"]?.[0];

  const reject = (message: string) => {
    uploaded.forEach((f) => fs.unlink(f.path, () => {}));
    return res.status(400).json({ message });
  };

  if (!front || !back) return reject("Thiếu file ảnh.");
  if (!uploaded.every((f) => isRealImage(f.path))) return reject("File tải lên không phải là ảnh hợp lệ.");

  return res.json({
    front_image_url: `${API_PUBLIC_URL}/upload/seller/${front.filename}`,
    back_image_url: `${API_PUBLIC_URL}/upload/seller/${back.filename}`,
  });
});

export default router;
