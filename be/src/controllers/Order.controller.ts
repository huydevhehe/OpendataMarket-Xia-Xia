import { Response } from "express";
import * as orderService from "../services/Order.service";
import { AuthRequest } from "../middleware/VerifyToken";
import { sendError } from "../utils/httpError";

// 📌 Lấy tất cả order (admin xem tất cả, buyer/seller chỉ xem order liên quan)
export const getAll = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await orderService.getAll(req.user!));
  } catch (err) {
    sendError(res, err);
  }
};

// 📌 Lấy order theo id
export const getById = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await orderService.getById(req.params.id, req.user!));
  } catch (err) {
    sendError(res, err);
  }
};

// 📌 Tạo order (buyer)
export const create = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await orderService.create(req.body, req.user!.user_id));
  } catch (err) {
    sendError(res, err);
  }
};

// 📌 Cập nhật order
export const update = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await orderService.update(req.params.id, req.body, req.user!));
  } catch (err) {
    sendError(res, err);
  }
};

// 📌 Xóa order (admin)
export const remove = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await orderService.remove(req.params.id));
  } catch (err) {
    sendError(res, err);
  }
};
