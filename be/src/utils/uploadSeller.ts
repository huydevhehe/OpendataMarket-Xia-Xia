import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { badRequest } from "./httpError";
import type { AuthRequest } from "../middleware/VerifyToken";

export const SELLER_IMAGE_DIR = path.join(__dirname, "../../public/upload/seller");
export const SELLER_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".jfif", ".webp"];

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(SELLER_IMAGE_DIR, { recursive: true });
    cb(null, SELLER_IMAGE_DIR);
  },
  filename: (req, file, cb) => {
    // Gắn user_id để biết ai upload; phần ngẫu nhiên để không đoán được (ảnh giấy tờ tuỳ thân)
    const owner = (req as AuthRequest).user!.user_id;
    cb(null, `${owner}-${crypto.randomBytes(12).toString("hex")}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const fileFilter: multer.Options["fileFilter"] = (_req, file, cb) => {
  if (!SELLER_IMAGE_EXTENSIONS.includes(path.extname(file.originalname).toLowerCase())) {
    return cb(badRequest("Định dạng ảnh không hợp lệ"));
  }
  cb(null, true);
};

export const uploadSellerImages = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).fields([
  { name: "front_image", maxCount: 1 },
  { name: "back_image", maxCount: 1 },
]);

/** Kiểm tra magic bytes: JPEG, PNG hoặc WEBP */
export const isRealImage = (filePath: string) => {
  const head = Buffer.alloc(12);
  const fd = fs.openSync(filePath, "r");
  try {
    fs.readSync(fd, head, 0, 12, 0);
  } finally {
    fs.closeSync(fd);
  }
  const hex = head.toString("hex");
  return (
    hex.startsWith("ffd8ff") ||
    hex.startsWith("89504e470d0a1a0a") ||
    (head.toString("ascii", 0, 4) === "RIFF" && head.toString("ascii", 8, 12) === "WEBP")
  );
};
