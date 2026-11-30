const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export function getDatasetDownloadUrl(datasetId: string, token?: string) {
  const url = `${API_BASE}/dataset/${encodeURIComponent(datasetId)}/download`;
  return token ? `${url}?token=${encodeURIComponent(token)}` : url;
}
