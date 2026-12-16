import { Response } from "express";
import * as transactionService from "../services/Transaction.service";
import { AuthRequest } from "../middleware/VerifyToken";
import { sendError } from "../utils/httpError";

// 📌 Lấy tất cả transaction
export const getAll = async (_req: AuthRequest, res: Response) => {
  try {
    res.json(await transactionService.getAll());
  } catch (err) {
    sendError(res, err);
  }
};

// 📌 Lấy transaction theo id (buyer, seller, admin)
export const getById = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await transactionService.getById(req.params.id, req.user!));
  } catch (err) {
    sendError(res, err);
  }
};

// 📌 Tạo transaction
export const create = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await transactionService.create(req.body, req.user!));
  } catch (err) {
    sendError(res, err);
  }
};

// 📌 Cập nhật transaction (admin)
export const update = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await transactionService.update(req.params.id, req.body));
  } catch (err) {
    sendError(res, err);
  }
};

// 📌 Xóa transaction (admin)
export const remove = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await transactionService.remove(req.params.id));
  } catch (err) {
    sendError(res, err);
  }
};
