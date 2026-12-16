import { Request, Response } from "express";
import * as complaintService from "../services/complaint.service";
import { sendError } from "../utils/httpError";

export async function create(req: Request, res: Response) {
  try {
    res.json(await complaintService.createComplaint(req.user!.user_id, req.body));
  } catch (err) {
    sendError(res, err, "message");
  }
}

export async function sellerRespond(req: Request, res: Response) {
  try {
    res.json(await complaintService.sellerRespond(req.params.id, req.user!.user_id, req.body?.action));
  } catch (err) {
    sendError(res, err, "message");
  }
}

export async function adminClose(req: Request, res: Response) {
  try {
    res.json(await complaintService.adminCloseComplaint(req.params.id));
  } catch (err) {
    sendError(res, err, "message");
  }
}

export async function getSellerComplaints(req: Request, res: Response) {
  try {
    res.json(await complaintService.getComplaintsForSeller(req.user!.user_id));
  } catch (err) {
    sendError(res, err, "message");
  }
}

export async function getAdminComplaints(_req: Request, res: Response) {
  try {
    res.json(await complaintService.getAdminComplaints());
  } catch (err) {
    sendError(res, err, "message");
  }
}

// PATCH /api/complaints/:id/admin/refund
export async function adminRefundController(req: Request, res: Response) {
  try {
    const complaint = await complaintService.adminRefund(req.params.id);
    res.json({ success: true, complaint });
  } catch (err) {
    sendError(res, err, "message");
  }
}
