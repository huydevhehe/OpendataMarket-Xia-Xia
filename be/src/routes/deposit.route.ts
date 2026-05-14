import { Router } from "express";
import * as depositController from "../controllers/deposit.controller";
import { verifyToken, requireRole } from "../middleware/VerifyToken";

const router = Router();

// User yêu cầu nạp tiền
router.post("/request", verifyToken, depositController.requestDeposit);

// Admin lấy danh sách chờ duyệt
router.get("/admin/pending", verifyToken, requireRole(["admin"]), depositController.getPending);

// Admin duyệt nạp tiền
router.post("/admin/approve/:id", verifyToken, requireRole(["admin"]), depositController.approve);

// Admin từ chối nạp tiền
router.post("/admin/reject/:id", verifyToken, requireRole(["admin"]), depositController.reject);

export default router;
