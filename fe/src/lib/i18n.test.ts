import fs from "fs";
import path from "path";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { viToZh } from "@/locales/viToZh";
import { setActiveLocale, tr } from "./i18n";

afterEach(() => setActiveLocale("zh-TW"));

describe("tr()", () => {
  it("thay tham số ở cả hai ngôn ngữ", () => {
    setActiveLocale("vi");
    expect(tr("Đã sao chép: {0}", "ODM1")).toBe("Đã sao chép: ODM1");
    setActiveLocale("zh-TW");
    expect(tr("Đã sao chép: {0}", "ODM1")).toBe("已複製：ODM1");
  });

  it("dịch thông báo của backend, kể cả câu có giá trị thay đổi", () => {
    expect(tr("Tiêu đề không được để trống")).toBe("標題不可空白");
    expect(tr("Giải ngân escrow cho order abc12345")).toBe("訂單 abc12345 代管款項撥款");
  });

  it("giữ nguyên câu lạ", () => {
    expect(tr("câu chưa có trong từ điển")).toBe("câu chưa có trong từ điển");
    setActiveLocale("vi");
    expect(tr("câu chưa có trong từ điển")).toBe("câu chưa có trong từ điển");
  });
});

const SRC = path.resolve(__dirname, "..");
const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

/** Hằng số giữ câu tiếng Việt, được đưa qua tr() ở chỗ hiển thị. Giá trị vẫn phải có trong viToZh. */
const TRANSLATED_LATER: Record<string, string[]> = {
  "lib/apiError.ts": ["CONNECTION_ERROR"],
  "lib/chatMessages.ts": ["SYSTEM_MESSAGES"],
  "features/admin/withdraw.admin.tsx": ["STATUS_TEXT"],
};

const sourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    const name = path.relative(SRC, full).replace(/\\/g, "/");
    if (entry.isDirectory()) return name === "locales" || name === "app/api" ? [] : sourceFiles(full);
    const skip = !/\.tsx?$/.test(name) || /\.test\.tsx?$/.test(name) || name === "features/buyer/detail/datasetInfor.tsx";
    return skip ? [] : [name];
  });

const textOf = (node: ts.Node): string | null => {
  if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) return node.text;
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(" ");
  return null;
};

const isTrCall = (node: ts.Node): node is ts.CallExpression =>
  ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "tr";

/** Đã được xử lý: nằm trong tr(), console.*, nhánh so sánh với "zh-TW", hoặc hằng số dịch ở chỗ hiển thị */
function isHandled(node: ts.Node, file: string): boolean {
  for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (isTrCall(parent) && parent.arguments[0] === child) return true;
    if (ts.isCallExpression(parent) && parent.expression.getText().startsWith("console.")) return true;
    if (ts.isConditionalExpression(parent) && parent.condition !== child && parent.condition.getText().includes("zh-TW")) return true;
    if (ts.isIfStatement(parent) && parent.expression !== child && parent.expression.getText().includes("zh-TW")) return true;
    if (ts.isVariableDeclaration(parent) && TRANSLATED_LATER[file]?.includes(parent.name.getText())) return true;
  }
  return false;
}

function scan() {
  const unwrapped: string[] = [];
  const missing: string[] = [];
  for (const file of sourceFiles(SRC)) {
    const source = ts.createSourceFile(file, fs.readFileSync(path.join(SRC, file), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const at = (node: ts.Node) => `${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
    const visit = (node: ts.Node) => {
      const text = textOf(node)?.normalize("NFC").trim();
      if (text && VIETNAMESE.test(text)) {
        if (!isHandled(node, file)) unwrapped.push(`${at(node)}  ${text}`);
        const needsKey = (isTrCall(node.parent) && node.parent.arguments[0] === node) || TRANSLATED_LATER[file];
        if (needsKey && isHandled(node, file) && !Object.hasOwn(viToZh, (node as ts.StringLiteral).text)) {
          missing.push(`${at(node)}  ${text}`);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { unwrapped, missing };
}

describe("quét toàn bộ src", () => {
  const { unwrapped, missing } = scan();

  it("mọi câu trong tr() đều có bản tiếng Trung", () => {
    expect(missing).toEqual([]);
  });

  it("không còn câu tiếng Việt viết thẳng ra màn hình", () => {
    expect(unwrapped).toEqual([]);
  });
});
