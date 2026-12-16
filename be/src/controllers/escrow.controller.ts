import { Request, Response } from "express";
import * as escrowService from "../services/escrow.service";
import { optionalString, sendError } from "../utils/httpError";

const noteOf = (req: Request) => optionalString(req.body?.note, "Ghi chú", 1000);

// ADMIN GET ALL
export async function adminGetAll(_req: Request, res: Response) {
  try {
    res.json(await escrowService.getAllEscrowForAdmin());
  } catch (err) {
    sendError(res, err, "message");
  }
}

// ADMIN RELEASE
export async function adminRelease(req: Request, res: Response) {
  try {
    const result = await escrowService.adminReleaseEscrow(req.params.id, noteOf(req));
    res.json({ message: "Giải ngân thành công", result });
  } catch (err) {
    sendError(res, err, "message");
  }
}

// ADMIN REFUND
export async function adminRefund(req: Request, res: Response) {
  try {
    const result = await escrowService.adminRefundEscrow(req.params.id, noteOf(req));
    res.json({ message: "Hoàn tiền thành công", result });
  } catch (err) {
    sendError(res, err, "message");
  }
}

// ADMIN EXTEND
export async function adminExtend(req: Request, res: Response) {
  try {
    const result = await escrowService.adminExtendEscrow(req.params.id, Number(req.body?.extraDays), noteOf(req));
    res.json({ message: "Gia hạn thành công", result });
  } catch (err) {
    sendError(res, err, "message");
  }
}

// SELLER GET MY ESCROW
export async function sellerGetMyEscrow(req: Request, res: Response) {
  try {
    res.json(await escrowService.getEscrowForSeller(req.user!.user_id));
  } catch (err) {
    sendError(res, err, "message");
  }
}
