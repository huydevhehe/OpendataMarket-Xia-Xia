import { tr } from "@/lib/i18n";
/** Mô tả trong sổ ví: bỏ mã nội bộ của admin và rút gọn mã đơn cho dễ đọc */
export function ledgerDescription(text?: string | null): string {
  if (!text) return tr("Không có mô tả");
  const short = text
    .replace(/\s*\(AdminID: [^)]*\)/i, "")
    .replace(/\b([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "$1");
  return tr(short);
}

/** Ghi chú escrow: mỗi lần gia hạn là một dòng "[+3 ngày] ..." */
export function escrowNote(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      const extended = /^\[\+(\d+) ngày\] ?(.*)$/.exec(line);
      return extended ? `[+${tr("{0} ngày", extended[1])}] ${tr(extended[2])}` : tr(line);
    })
    .join("; ");
}
