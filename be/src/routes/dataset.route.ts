import { Router } from "express";
import * as datasetController from "../controllers/Dataset.controller";
import { verifyToken, requireRole, optionalAuth } from "../middleware/VerifyToken";
import { uploadBoth } from "../utils/uploadBoth";

const router = Router();

// 🟢 Public: ai cũng xem được dataset đang hiển thị; chủ/admin xem được cả dataset ẩn
router.get("/active", datasetController.getAllActive);
router.get("/:id", optionalAuth, datasetController.getById);

router.get("/:id/preview", optionalAuth, datasetController.getPreview);
router.get("/:id/download", optionalAuth, datasetController.downloadFile);
router.get("/:id/sample", optionalAuth, datasetController.downloadSample);

// 🔒 Seller/Admin: có quyền quản lý dataset
router.get("/", verifyToken, requireRole(["seller", "admin"]), datasetController.getAll);
router.post("/", verifyToken, requireRole(["seller", "admin"]), uploadBoth, datasetController.create);
router.put("/:id", verifyToken, requireRole(["seller", "admin"]), uploadBoth, datasetController.update);
router.delete("/:id", verifyToken, requireRole(["seller", "admin"]), datasetController.remove);

// 🧩 Lấy dataset theo seller_id / tên seller
router.get("/seller/:sellerId", optionalAuth, datasetController.getBySellerId);
router.get("/seller/name/:sellerName", optionalAuth, datasetController.getBySellerName);
export default router;
