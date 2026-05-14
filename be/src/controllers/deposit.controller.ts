import { Request, Response } from "express";
import * as depositService from "../services/deposit.service";

export const requestDeposit = async (req: any, res: Response) => {
  try {
    const { amount } = req.body;
    const userId = req.user.user_id;

    const result = await depositService.createDepositRequest(userId, amount);
    return res.json(result);
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
};

export const getPending = async (req: Request, res: Response) => {
  try {
    const result = await depositService.getPendingDeposits();
    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
};

export const approve = async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const adminId = req.user.user_id;

    const result = await depositService.adminApproveDeposit(id, adminId);
    return res.json(result);
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
};

export const reject = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await depositService.adminRejectDeposit(id);
    return res.json(result);
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
};
