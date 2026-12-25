import { Request, Response, Router } from "express";
import { requireRole, verifyToken } from "../middleware/VerifyToken";
import { getOverview } from "../services/overview.service";
import { sendError } from "../utils/httpError";

const router = Router();

router.get("/overview", verifyToken, requireRole(["admin"]), async (_req: Request, res: Response) => {
  try {
    res.json(await getOverview());
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
