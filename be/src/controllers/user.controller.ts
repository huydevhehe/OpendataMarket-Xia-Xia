import { Request, Response } from "express";
import * as userService from "../services/user.services";
import { forbidden, notFound, sendError } from "../utils/httpError";

// 📌 Lấy tất cả user (admin only)
export const getAll = async (_req: Request, res: Response) => {
  try {
    const users = await userService.getAll();
    res.json({ success: true, data: users });
  } catch (err) {
    sendError(res, err, "message");
  }
};

// 📌 Lấy user theo id (buyer/seller chỉ được xem chính mình)
export const getById = async (req: Request, res: Response) => {
  try {
    const targetId = req.params.id;
    const currentUser = req.user!;

    if (currentUser.role !== "admin" && currentUser.user_id !== targetId) {
      throw forbidden("Không được xem thông tin người khác");
    }

    const user = await userService.getById(targetId);
    if (!user) throw notFound("Không tìm thấy người dùng");

    res.json({ success: true, data: user });
  } catch (err) {
    sendError(res, err, "message");
  }
};

// 📌 Admin tạo user
export const create = async (req: Request, res: Response) => {
  try {
    const newUser = await userService.create(req.body ?? {});
    res.status(201).json({ success: true, data: newUser });
  } catch (err) {
    sendError(res, err, "message");
  }
};

// 📌 Cập nhật user
export const update = async (req: Request, res: Response) => {
  try {
    const targetId = req.params.id;
    const currentUser = req.user!;

    let updatedUser;
    if (currentUser.role === "admin") {
      updatedUser = await userService.adminUpdate(targetId, req.body ?? {}, currentUser.user_id);
    } else {
      if (currentUser.user_id !== targetId) throw forbidden("Không được sửa thông tin người khác");
      updatedUser = await userService.updateProfile(targetId, req.body ?? {});
    }

    res.json({ success: true, data: updatedUser });
  } catch (err) {
    sendError(res, err, "message");
  }
};

// 📌 Xóa user (admin only)
export const remove = async (req: Request, res: Response) => {
  try {
    const deletedUser = await userService.remove(req.params.id, req.user!.user_id);
    res.json({ success: true, data: deletedUser });
  } catch (err) {
    sendError(res, err, "message");
  }
};

// 📌 Lấy thông tin chính user (Profile)
export const getProfile = async (req: Request, res: Response) => {
  try {
    const user = await userService.getById(req.user!.user_id);
    if (!user) throw notFound("Không tìm thấy người dùng");

    res.json({ success: true, data: user });
  } catch (err) {
    sendError(res, err, "message");
  }
};

// 📌 Cập nhật thông tin chính user (Profile)
export const updateProfile = async (req: Request, res: Response) => {
  try {
    const updatedUser = await userService.updateProfile(req.user!.user_id, req.body ?? {});
    res.json({ success: true, data: updatedUser });
  } catch (err) {
    sendError(res, err, "message");
  }
};
