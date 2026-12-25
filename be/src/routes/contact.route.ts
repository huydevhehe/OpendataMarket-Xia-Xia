import { Router } from "express";
import * as contactController from "../controllers/contact.controller";
import { requireRole, verifyToken } from "../middleware/VerifyToken";
import { rateLimit } from "../utils/rateLimit";

const router = Router();
const limit = rateLimit(10, 10 * 60 * 1000);

// Khách gửi form liên hệ / đăng ký nhận tin (không cần đăng nhập)
router.post("/", limit, contactController.create);
router.post("/subscribe", limit, contactController.subscribe);

// Admin đọc và đánh dấu đã xử lý
router.get("/", verifyToken, requireRole(["admin"]), contactController.getAll);
router.patch("/:id", verifyToken, requireRole(["admin"]), contactController.setHandled);

export default router;
