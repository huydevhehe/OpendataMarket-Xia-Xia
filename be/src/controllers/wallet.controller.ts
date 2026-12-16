// be/src/controllers/wallet.controller.ts
import { Response } from "express";
import { AuthRequest } from "../middleware/VerifyToken";
import * as walletService from "../services/wallet.service";
import { sendError } from "../utils/httpError";

export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await walletService.getMyWallet(req.user!));
  } catch (err) {
    sendError(res, err);
  }
};

export const adminGetAllWallets = async (_req: AuthRequest, res: Response) => {
  try {
    res.json(await walletService.adminGetAllWallets());
  } catch (err) {
    sendError(res, err);
  }
};

export const adminAdjustWallet = async (req: AuthRequest, res: Response) => {
  try {
    const { user_id, amountDelta, reason } = req.body ?? {};
    res.json(await walletService.adminAdjustWallet(user_id, amountDelta, reason, req.user!.user_id));
  } catch (err) {
    sendError(res, err);
  }
};
