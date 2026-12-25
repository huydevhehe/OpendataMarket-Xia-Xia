import { messagePatterns, viToZh, zhToVi } from "@/locales/viToZh";

export type Locale = "zh-TW" | "vi";

let active: Locale = "zh-TW";

/** LanguageProvider gọi mỗi khi ngôn ngữ thay đổi */
export function setActiveLocale(locale: Locale) {
  active = locale;
}

/** Mã vùng cho ngày giờ */
export const dateLocale = () => (active === "vi" ? "vi-VN" : "zh-TW");

function toChinese(text: string): string {
  if (Object.hasOwn(viToZh, text)) return viToZh[text];
  for (const [pattern, template] of messagePatterns) {
    const m = pattern.exec(text);
    if (m) return template.replace(/\$(\d)/g, (_, i) => viToZh[m[i]] ?? m[i]);
  }
  return text;
}

/**
 * Câu hiển thị theo ngôn ngữ đang chọn. Viết câu tiếng Việt ngay tại chỗ, bản tiếng Trung nằm ở
 * locales/viToZh.ts. Chỗ có giá trị thay đổi thì ghi {0}, {1}...; câu lạ được giữ nguyên.
 * Component dùng tr() phải gọi useLanguage() để vẽ lại khi đổi ngôn ngữ.
 */
export function tr(text: string, ...params: unknown[]): string {
  const template = active === "vi" ? zhToVi[text] ?? text : toChinese(text);
  return params.length ? template.replace(/\{(\d+)\}/g, (_, i) => String(params[i] ?? "")) : template;
}
