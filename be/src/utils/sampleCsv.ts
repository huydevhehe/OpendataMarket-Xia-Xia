import fs from "fs";
import { parse } from "csv-parse/sync";

/**
 * Lấy dòng tiêu đề + tối đa `maxRows` dòng đầu, giữ nguyên văn bản gốc (kể cả ô nhiều dòng).
 * `fraction` < 1 để bản mẫu không bao giờ là toàn bộ file.
 */
export function buildCsvSample(filePath: string, maxRows: number, fraction: number): string {
  const rows = parse(fs.readFileSync(filePath, "utf8"), {
    bom: true,
    raw: true,
    relax_column_count: true,
    skip_empty_lines: true,
  }) as unknown as { raw: string }[];

  const dataRows = Math.max(rows.length - 1, 0);
  const allowed = Math.min(maxRows, fraction >= 1 ? dataRows : Math.max(1, Math.floor(dataRows * fraction)));
  return "﻿" + rows.slice(0, allowed + 1).map((r) => r.raw.replace(/[\r\n]+$/, "")).join("\n") + "\n";
}
