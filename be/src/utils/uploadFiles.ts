import fs from "fs/promises";
import path from "path";
import prisma from "./prisma";
import { SELLER_IMAGE_DIR } from "./uploadSeller";

const UPLOAD_DIR = path.join(__dirname, "../../public/upload");

// Xoá file hỏng thì chỉ ghi log: dữ liệu trong DB đã đổi xong, không được làm hỏng thao tác của người dùng
const removeFile = async (filePath: string) => {
  try {
    await fs.unlink(filePath);
  } catch (err: any) {
    if (err?.code !== "ENOENT") console.warn("[upload] Không xoá được file:", path.basename(filePath), err?.code);
  }
};

/** Xoá file dữ liệu / ảnh bìa không còn dataset nào dùng */
export const deleteDatasetFiles = async (urls: (string | null | undefined)[]) => {
  for (const url of urls) {
    if (!url) continue;
    const filePath = path.join(UPLOAD_DIR, "..", url);
    if (!filePath.startsWith(UPLOAD_DIR + path.sep)) continue;
    const stillUsed = await prisma.dataset.count({ where: { OR: [{ file_url: url }, { thumbnail_url: url }] } });
    if (!stillUsed) await removeFile(filePath);
  }
};

/** Xoá ảnh giấy tờ tuỳ thân theo địa chỉ đã lưu trong hồ sơ */
export const deleteSellerImages = async (urls: string[]) => {
  for (const url of urls) {
    const name = path.posix.basename(url);
    if (/^[\w-]+\.\w+$/.test(name)) await removeFile(path.join(SELLER_IMAGE_DIR, name));
  }
};
