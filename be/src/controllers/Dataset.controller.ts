import { Response } from "express";
import * as datasetService from "../services/Dataset.service";
import { AuthRequest, authenticate } from "../middleware/VerifyToken";
import path from "path";
import fs from "fs";
import { readPreviewFile } from "../utils/readPreview";
import { buildCsvSample } from "../utils/sampleCsv";
import { badRequest, notFound, sendError } from "../utils/httpError";

const PUBLIC_DIR = path.join(__dirname, "../../public");
// Người chưa mua chỉ xem được tối đa 20% dữ liệu của dataset trả phí
const FREE_LOOK_FRACTION = 0.2;

type UploadedFields = {
  thumbnail_url?: Express.Multer.File[];
  file_url?: Express.Multer.File[];
};

// Đường dẫn file luôn do server tạo ra từ file vừa upload
const fileFields = (req: AuthRequest) => {
  const files = req.files as UploadedFields | undefined;
  const thumbnail = files?.thumbnail_url?.[0];
  const datasetFile = files?.file_url?.[0];
  return {
    ...(thumbnail ? { thumbnail_url: `/upload/thumbnails/${thumbnail.filename}` } : {}),
    ...(datasetFile
      ? {
          file_url: `/upload/datasets/${datasetFile.filename}`,
          file_size_mb: (datasetFile.size / (1024 * 1024)).toFixed(2),
          file_format: path.extname(datasetFile.originalname).replace(".", "").toUpperCase(),
        }
      : {}),
  };
};

// Request lỗi thì xoá file vừa upload để không để lại rác
const discardUploads = (req: AuthRequest) => {
  const files = req.files as UploadedFields | undefined;
  for (const file of [...(files?.thumbnail_url ?? []), ...(files?.file_url ?? [])]) {
    fs.unlink(file.path, () => {});
  }
};

const isFree = (d: { price_vnd: number | null; price_eth: number | null }) => !d.price_vnd && !d.price_eth;

/** Dataset ẩn chỉ admin / chủ / người đã mua mới thấy; người khác nhận 404 */
const loadVisible = async (req: AuthRequest) => {
  const dataset = await datasetService.getById(req.params.id);
  if (!dataset) throw notFound("Dataset không tồn tại");
  const fullAccess = await datasetService.hasFullAccess(dataset, req.user);
  if (!dataset.is_active && !fullAccess) throw notFound("Dataset không tồn tại");
  return { dataset, fullAccess };
};

const filePathOf = (dataset: { file_url: string }) => {
  const filePath = path.join(PUBLIC_DIR, dataset.file_url);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) throw notFound("File không tồn tại trên server");
  return filePath;
};

// 🟢 Seller tạo dataset
export const create = async (req: AuthRequest, res: Response) => {
  try {
    const dataset = await datasetService.create(req.user!.user_id, req.body, fileFields(req));
    res.status(201).json({ message: "✅ Dataset created successfully", data: dataset });
  } catch (err) {
    discardUploads(req);
    sendError(res, err);
  }
};

export const getAll = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await datasetService.getAll(req.user!));
  } catch (err) {
    sendError(res, err);
  }
};

export const getAllActive = async (_req: AuthRequest, res: Response) => {
  try {
    res.json(await datasetService.getAllActive());
  } catch (err) {
    sendError(res, err);
  }
};

export const getById = async (req: AuthRequest, res: Response) => {
  try {
    res.json((await loadVisible(req)).dataset);
  } catch (err) {
    sendError(res, err);
  }
};

export const getBySellerId = async (req: AuthRequest, res: Response) => {
  try {
    const data = await datasetService.getBySellerId(req.params.sellerId, req.user);
    res.json({ message: "Lấy danh sách dataset của seller thành công", data });
  } catch (err) {
    sendError(res, err, "message");
  }
};

export const getBySellerName = async (req: AuthRequest, res: Response) => {
  try {
    const data = await datasetService.getBySellerName(req.params.sellerName, req.user);
    res.json({ message: "Lấy danh sách dataset theo tên seller thành công", data });
  } catch (err) {
    sendError(res, err, "message");
  }
};

// 🟢 Seller cập nhật dataset
export const update = async (req: AuthRequest, res: Response) => {
  try {
    res.json(await datasetService.update(req.params.id, req.user!, req.body ?? {}, fileFields(req)));
  } catch (err) {
    discardUploads(req);
    sendError(res, err);
  }
};

// 🟢 Xoá dataset
export const remove = async (req: AuthRequest, res: Response) => {
  try {
    await datasetService.remove(req.params.id, req.user!);
    res.json({ message: "Deleted successfully" });
  } catch (err) {
    sendError(res, err);
  }
};

export const getPreview = async (req: AuthRequest, res: Response) => {
  try {
    const { dataset, fullAccess } = await loadVisible(req);
    const filePath = filePathOf(dataset);
    if (![".csv", ".json", ".jsonl", ".ndjson"].includes(path.extname(filePath).toLowerCase())) {
      throw badRequest("Định dạng file này không hỗ trợ xem trước");
    }

    const unrestricted = fullAccess || isFree(dataset);
    const max = unrestricted ? 100 : 10;
    const requested = Math.floor(Number(req.query.limit)) || 5;
    const preview: any = await readPreviewFile(filePath, Math.min(Math.max(requested, 1), max));

    if (!unrestricted) {
      const allowed = preview.total_rows ? Math.max(1, Math.floor(preview.total_rows * FREE_LOOK_FRACTION)) : 5;
      preview.rows = preview.rows.slice(0, allowed);
    }

    res.json({ success: true, message: "Preview fetched successfully", data: preview });
  } catch (err) {
    sendError(res, err, "message");
  }
};

export const downloadFile = async (req: AuthRequest, res: Response) => {
  try {
    // Link tải trên trình duyệt không gửi được header nên chấp nhận thêm ?token=
    const queryToken = typeof req.query.token === "string" ? req.query.token : "";
    let user = req.user;
    if (!user && queryToken) user = (await authenticate(queryToken)).user;

    const dataset = await datasetService.getById(req.params.id);
    if (!dataset) throw notFound("Dataset không tồn tại");

    if (!(isFree(dataset) && dataset.is_active)) {
      if (!user) return res.status(401).json({ error: "Bạn cần đăng nhập để tải dataset này" });
      if (!(await datasetService.hasFullAccess(dataset, user))) {
        return res.status(403).json({ error: "Bạn chưa mua dataset này hoặc đơn hàng chưa hoàn tất thanh toán" });
      }
    }

    const filePath = filePathOf(dataset);
    return res.download(filePath, path.basename(filePath));
  } catch (err) {
    return sendError(res, err);
  }
};

export const downloadSample = async (req: AuthRequest, res: Response) => {
  try {
    const { dataset, fullAccess } = await loadVisible(req);
    const filePath = filePathOf(dataset);
    if (path.extname(filePath).toLowerCase() !== ".csv") throw badRequest("Only CSV supported for sample download.");

    const sample = buildCsvSample(filePath, 50, fullAccess || isFree(dataset) ? 1 : FREE_LOOK_FRACTION);
    res.attachment(`${dataset.title.replace(/[\\/:*?"<>|]/g, "_")}_sample.csv`);
    res.type("text/csv; charset=utf-8").send(sample);
  } catch (err) {
    sendError(res, err, "message");
  }
};
