// be/src/controllers/withdraw.controller.ts
import { Response } from "express";
import { AuthRequest } from "../middleware/VerifyToken";
import * as withdrawService from "../services/withdraw.service";
import { sendError } from "../utils/httpError";

export const create = async (req: AuthRequest, res: Response) => {
  try {
    const { amount, note } = req.body ?? {};
    res.json(await withdrawService.createWithdrawRequest(req.user!, amount, note));
  } catch (err) {
    sendError(res, err);
  }
};

export const getMyRequests = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await withdrawService.getMyWithdrawRequests(req.user!));
  } catch (err) {
    sendError(res, err);
  }
};

export const adminGetAll = async (_req: AuthRequest, res: Response) => {
  try {
    res.json(await withdrawService.adminGetAllWithdrawRequests());
  } catch (err) {
    sendError(res, err);
  }
};

export const adminApprove = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await withdrawService.adminApproveWithdraw(req.body?.withdraw_id, req.user!.user_id));
  } catch (err) {
    sendError(res, err);
  }
};

export const adminReject = async (req: AuthRequest, res: Response) => {
  try {
    const { withdraw_id, note } = req.body ?? {};
    res.json(await withdrawService.adminRejectWithdraw(withdraw_id, req.user!.user_id, note));
  } catch (err) {
    sendError(res, err);
  }
};
