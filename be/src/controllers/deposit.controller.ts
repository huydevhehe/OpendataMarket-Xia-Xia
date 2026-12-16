import { Request, Response } from "express";
import * as depositService from "../services/deposit.service";
import { sendError } from "../utils/httpError";

export const requestDeposit = async (req: Request, res: Response) => {
  try {
    return res.json(await depositService.createDepositRequest(req.user!.user_id, req.body?.amount));
  } catch (err) {
    return sendError(res, err);
  }
};

export const getPending = async (_req: Request, res: Response) => {
  try {
    return res.json(await depositService.getPendingDeposits());
  } catch (err) {
    return sendError(res, err);
  }
};

export const approve = async (req: Request, res: Response) => {
  try {
    return res.json(await depositService.adminApproveDeposit(req.params.id, req.user!.user_id));
  } catch (err) {
    return sendError(res, err);
  }
};

export const reject = async (req: Request, res: Response) => {
  try {
    return res.json(await depositService.adminRejectDeposit(req.params.id, req.user!.user_id));
  } catch (err) {
    return sendError(res, err);
  }
};
