import { tr } from "@/lib/i18n";
import { API_BASE } from "./apiBase";
import { getToken } from "./session";

export function fileNameFrom(disposition: string | null, fallback: string): string {
  const encoded = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      /* tên hỏng thì dùng tên thường */
    }
  }
  return disposition?.match(/filename="?([^";]+)"?/i)?.[1] || fallback;
}

/** Gọi API kèm mã đăng nhập ở header, không bao giờ để mã trên địa chỉ */
export async function fetchFile(url: string): Promise<Response> {
  const token = getToken();
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error || body?.message || tr("Không tải được file, vui lòng thử lại."));
  }
  return res;
}

export async function downloadDataset(datasetId: string, kind: "download" | "sample" = "download") {
  const res = await fetchFile(`${API_BASE}/dataset/${encodeURIComponent(datasetId)}/${kind}`);
  const name = fileNameFrom(res.headers.get("Content-Disposition"), `dataset-${datasetId.slice(0, 8)}.csv`);
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
