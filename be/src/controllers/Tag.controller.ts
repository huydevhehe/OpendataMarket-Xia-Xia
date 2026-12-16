import { Response } from "express";
import * as tagService from "../services/Tag.service";
import { AuthRequest } from "../middleware/VerifyToken";
import { sendError } from "../utils/httpError";

const handle = (action: (req: AuthRequest) => Promise<unknown>) => async (req: AuthRequest, res: Response) => {
  try {
    res.json(await action(req));
  } catch (err) {
    sendError(res, err);
  }
};

export const getAll = handle(() => tagService.getAll());
export const getById = handle((req) => tagService.getById(req.params.id));
export const create = handle((req) => tagService.create(req.body, req.user!));
export const update = handle((req) => tagService.update(req.params.id, req.body, req.user!));
export const remove = handle((req) => tagService.remove(req.params.id, req.user!));
