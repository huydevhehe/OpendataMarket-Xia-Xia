import { tr } from "@/lib/i18n";
import { toast } from "sonner";
import { apiError } from "./apiError";
import { downloadDataset } from "./downloadDataset";

/** Tải file và báo tiến trình cho người bấm */
export async function startDownload(datasetId: string, kind: "download" | "sample" = "download") {
  const id = toast.loading(tr("Đang tải file..."));
  try {
    await downloadDataset(datasetId, kind);
    toast.success(tr("Đã tải xong, xem trong thư mục tải về của máy."), { id });
  } catch (err) {
    toast.error(apiError(err, tr("Không tải được file, vui lòng thử lại.")), { id });
  }
}
