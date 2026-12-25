import { Request, Response } from "express";
import * as contactService from "../services/contact.service";
import { sendError } from "../utils/httpError";

export const create = async (req: Request, res: Response) => {
  try {
    await contactService.createMessage(req.body);
    return res.status(201).json({ ok: true });
  } catch (err) {
    return sendError(res, err);
  }
};

export const subscribe = async (req: Request, res: Response) => {
  try {
    await contactService.subscribe(req.body);
    return res.status(201).json({ ok: true });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getAll = async (_req: Request, res: Response) => {
  try {
    return res.json(await contactService.getAll());
  } catch (err) {
    return sendError(res, err);
  }
};

export const setHandled = async (req: Request, res: Response) => {
  try {
    return res.json(await contactService.setHandled(req.params.id, req.body?.handled));
  } catch (err) {
    return sendError(res, err);
  }
};
