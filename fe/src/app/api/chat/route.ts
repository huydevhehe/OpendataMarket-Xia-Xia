// app/api/chat/route.ts — Chat + check URL (VirusTotal) + cảnh báo file theo đuôi
import { NextResponse } from "next/server";

/* ========= CONFIG ========= */
const API_KEY = process.env.OPENROUTER_API_KEY as string;
const APP_DOMAIN = process.env.APP_DOMAIN || "http://localhost:3000";
const APP_TITLE = process.env.APP_TITLE || "OpenDataMarket Chat";
const VT_API_KEY = process.env.VIRUSTOTAL_API_KEY as string | undefined;

if (!API_KEY) {
  console.warn(
    "[Warning] Missing OPENROUTER_API_KEY. Vui lòng thêm OPENROUTER_API_KEY vào fe/.env.local."
  );
}
/* ========================== */

/* ========= UTILS ========= */
function normalizeVN(str: string) {
  return (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
/* ========================= */

/* ========= LOCAL FAQ (free) ========= */
const KNOWLEDGE = [
  {
    keywords: [
      "ten du an",
      "du an ten gi",
      "ten cai san",
      "san nay ten gi",
      "ten web",
      "project name",
      "ten app",
      "opendatamarket",
      "專案名稱",
      "平台名稱",
      "網站名稱",
    ],
    answer:
      "本專案為 OpenDataMarket（開放資料市集），為一聚焦於高品質數據交易與共享之現代化平台，安全連結資料買方與賣方。\n(Tên dự án là OpenDataMarket – sàn giao dịch dataset mở kết nối người mua và người bán dữ liệu.)",
  },
  {
    keywords: ["dataset la gi", "dataset", "du lieu", "data la gi", "資料集", "什麼是資料集", "數據集"],
    answer:
      "資料集 (Dataset) 是經過結構化整理的數據檔案集合（如 CSV、Excel、JSON 等），廣泛應用於商業智慧報表、學術研究或機器學習 AI 模型訓練。\n(Dataset là tập dữ liệu có cấu trúc dùng cho phân tích hoặc huấn luyện mô hình AI.)",
  },
  {
    keywords: ["gia", "mua dataset", "thanh toan", "mua nhu the nao", "價格", "購買資料", "如何付款", "付款方式", "儲值", "nap tien", "購買", "錢包"],
    answer:
      "平台全站採新臺幣 (NT$) 計價，支援台灣 Pay 掃碼付款及 ATM 跨行轉帳儲值至錢包。購買後資金由系統智慧代管 (Escrow) 3天，保障買賣雙方權益，確認後可隨時下載完整檔案。\n(Thanh toán bằng NT$ qua Taiwan Pay / ATM chuyển khoản ngân hàng, có cơ chế ký quỹ Escrow bảo vệ 3 ngày.)",
  },
  {
    keywords: ["tai khoan", "dang nhap", "dang ky", "ho so", "帳號", "註冊", "登入", "個人檔案", "賣家認證"],
    answer:
      "會員帳戶提供個人資料維護、已購資料集管理與錢包儲值功能。通過身分證/居留證與銀行帳號審核後，更可升級為認證賣家刊登資料集販售。\n(Tài khoản giúp quản lý dataset đã mua, ví tiền NT$, và đăng ký xác minh Seller để bán dữ liệu.)",
  },
];

function scoreForKeyword(msgTokens: string[], key: string) {
  const keyTokens = normalizeVN(key)
    .split(" ")
    .filter((w) => w.length >= 2);
  if (!keyTokens.length) return 0;
  const msg = msgTokens.join(" ");
  // So cả từ: "gia" không được khớp trong "giao thong"
  if (` ${msg} `.includes(` ${keyTokens.join(" ")} `)) return 10;
  let s = 0;
  for (const t of keyTokens) if (msgTokens.includes(t)) s += 2;
  return s;
}
function searchLocalAnswer(text: string, minScore = 3) {
  const msgNorm = normalizeVN(text);
  const msgTokens = msgNorm.split(" ").filter(Boolean);
  let best = { score: 0, answer: null as string | null };
  for (const item of KNOWLEDGE) {
    let maxK = 0;
    for (const k of item.keywords) {
      // Tiếng Trung không tách từ bằng dấu cách nên so trực tiếp trên câu gốc
      // Nhiều mục cùng khớp thì lấy cụm dài hơn: "購買資料" thắng "資料集"
      const score = /[\u3400-\u9fff]/.test(k) ? (text.includes(k) ? 10 + k.length / 100 : 0) : scoreForKeyword(msgTokens, k);
      maxK = Math.max(maxK, score);
    }
    if (maxK > best.score) best = { score: maxK, answer: item.answer };
  }
  return best.score >= minScore ? best.answer : null;
}
/* ==================================== */

/* ========= TIME & WEATHER (TAIWAN) ========= */
function getTWTime() {
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());
}

function getDayPeriod() {
  const hour = parseInt(
    new Intl.DateTimeFormat("zh-TW", {
      timeZone: "Asia/Taipei",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
    10
  );
  if (hour >= 5 && hour < 11) return "早上";
  if (hour >= 11 && hour < 14) return "中午";
  if (hour >= 14 && hour < 18) return "下午";
  if (hour >= 18 && hour <= 23) return "晚上";
  return "深夜";
}

const CITY_ALIAS = new Map<string, string>([
  ["taipei", "Taipei"],
  ["tai pei", "Taipei"],
  ["dai bac", "Taipei"],
  ["tp dai bac", "Taipei"],
  ["new taipei", "New Taipei"],
  ["tan bac", "New Taipei"],
  ["taichung", "Taichung"],
  ["dai trung", "Taichung"],
  ["kaohsiung", "Kaohsiung"],
  ["cao hung", "Kaohsiung"],
  ["tainan", "Tainan"],
  ["dai nam", "Tainan"],
  ["taoyuan", "Taoyuan"],
  ["dao vien", "Taoyuan"],
  ["hsinchu", "Hsinchu"],
  ["tan truc", "Hsinchu"],
  ["keelung", "Keelung"],
  ["co long", "Keelung"],
  ["hualien", "Hualien"],
  ["hoa lien", "Hualien"],
  ["chiayi", "Chiayi"],
  ["gia nghia", "Chiayi"],
  ["yilan", "Yilan"],
  ["nghi lan", "Yilan"],
]);

function extractCityFromNL(text: string) {
  // Kiểm tra tên tiếng Trung trực tiếp
  if (text.includes("台北") || text.includes("臺北")) return "Taipei";
  if (text.includes("新北")) return "New Taipei";
  if (text.includes("台中") || text.includes("臺中")) return "Taichung";
  if (text.includes("高雄")) return "Kaohsiung";
  if (text.includes("台南") || text.includes("臺南")) return "Tainan";
  if (text.includes("桃園")) return "Taoyuan";
  if (text.includes("新竹")) return "Hsinchu";
  if (text.includes("基隆")) return "Keelung";
  if (text.includes("花蓮")) return "Hualien";
  if (text.includes("嘉義")) return "Chiayi";
  if (text.includes("宜蘭")) return "Yilan";

  const norm = normalizeVN(text);
  for (const [k, v] of CITY_ALIAS.entries())
    if (norm.includes(k)) return v;
  const m = norm.match(
    /\b(?:o|tai)\s+([a-z\s\-]{2,})(?=\s|$)/i
  );
  if (m && m[1]) return m[1].trim();
  return null;
}

async function getWeather(cityText: string) {
  try {
    const cityQuery =
      extractCityFromNL(cityText) || "Taipei";
    const alias =
      CITY_ALIAS.get(normalizeVN(cityQuery)) || cityQuery;

    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        alias
      )}&count=1&language=zh`,
      { cache: "no-store" }
    );
    const geo = (await geoRes.json())?.results?.[0];
    if (!geo) return "查無此台灣城市氣象資訊 😢 (Không tìm thấy địa điểm)";

    const wRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}` +
        `&current=temperature_2m,precipitation_probability&timezone=Asia%2FTaipei`,
      { cache: "no-store" }
    );
    const data = await wRes.json();
    const temp = data?.current?.temperature_2m;
    const rain = data?.current?.precipitation_probability;
    return `🌤 目前台灣【${geo.name}】氣溫為 ${temp}°C，降雨機率：${rain}%。`;
  } catch {
    return "目前暫時無法取得氣象資料 🙏 請稍後再試。";
  }
}
/* ==================================== */

/* ========= URL CHECK (VirusTotal) ========= */
function extractFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : null;
}

type SimpleUrlRisk = "safe" | "suspicious" | "dangerous" | "unknown";

async function checkUrlWithVirusTotal(
  url: string
): Promise<{ level: SimpleUrlRisk; note: string }> {
  if (!VT_API_KEY) {
    return {
      level: "unknown",
      note:
        "ℹ️ Hiện chưa quét được link này. Bạn chỉ nên mở nếu tin tưởng người gửi, và đừng nhập mật khẩu hay thông tin ngân hàng trên trang lạ.",
    };
  }

  try {
    const scanRes = await fetch("https://www.virustotal.com/api/v3/urls", {
      method: "POST",
      headers: {
        "x-apikey": VT_API_KEY,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: `url=${encodeURIComponent(url)}`,
    });

    const scanJson = (await scanRes.json()) as any;
    const analysisId = scanJson?.data?.id;
    if (!analysisId) {
      return {
        level: "unknown",
        note: "ℹ️ Không lấy được mã phân tích từ VirusTotal cho link này.",
      };
    }

    const reportRes = await fetch(
      `https://www.virustotal.com/api/v3/analyses/${analysisId}`,
      { headers: { "x-apikey": VT_API_KEY } }
    );
    const reportJson = (await reportRes.json()) as any;
    const stats =
      reportJson?.data?.attributes?.stats ||
      reportJson?.data?.attributes?.last_analysis_stats;

    if (!stats) {
      return {
        level: "unknown",
        note:
          "ℹ️ VirusTotal không trả về thống kê rõ ràng, bạn nên cẩn thận khi bấm link này.",
      };
    }

    const malicious = stats.malicious ?? 0;
    const suspicious = stats.suspicious ?? 0;

    if (malicious > 0) {
      return {
        level: "dangerous",
        note: `⚠ VirusTotal: **${malicious} engine** đánh dấu URL này là *malicious*. Tuyệt đối không nên bấm vào link này hoặc nhập mật khẩu / thông tin ngân hàng.`,
      };
    }

    if (suspicious > 0) {
      return {
        level: "suspicious",
        note: `⚠ VirusTotal: có **${suspicious} engine** đánh dấu URL này là *suspicious*. Chỉ mở nếu bạn thật sự tin tưởng nguồn gửi.`,
      };
    }

    return {
      level: "safe",
      note:
        "✅ VirusTotal: chưa engine nào đánh dấu URL này là nguy hiểm. Tuy nhiên bạn vẫn nên cẩn thận khi đăng nhập hoặc chia sẻ dữ liệu.",
    };
  } catch (e) {
    console.error("VirusTotal URL check error:", e);
    return {
      level: "unknown",
      note:
        "ℹ️ Lỗi khi gọi VirusTotal, hiện chỉ cảnh báo được ở mức cơ bản.",
    };
  }
}
/* =========================================== */

/* ========= FILE META (đuôi file) ========= */
type FileMeta = { name?: string; type?: string; size?: number };
type FileRisk = "safe" | "suspicious" | "dangerous" | "unknown";

function analyzeFileMeta(meta?: FileMeta) {
  if (!meta?.name) {
    return {
      level: "unknown" as FileRisk,
      reply:
        "Mình không nhận được thông tin file nên chưa thể đánh giá mức độ an toàn. Bạn thử chọn lại file giúp mình nhé.",
    };
  }

  const name = meta.name;
  const size = meta.size ?? 0;
  const type = meta.type || "unknown";

  const lowerName = name.toLowerCase();
  const dotIndex = lowerName.lastIndexOf(".");
  const ext = dotIndex >= 0 ? lowerName.slice(dotIndex + 1) : "";

  const highRisk = [
    "exe",
    "bat",
    "cmd",
    "vbs",
    "js",
    "jse",
    "wsf",
    "ps1",
    "psm1",
    "scr",
    "pif",
    "com",
    "cpl",
    "dll",
    "sys",
    "drv",
    "apk",
    "jar",
    "gadget",
    "hta",
    "reg",
  ];
  const mediumRisk = [
    "docm",
    "xlsm",
    "pptm",
    "xlsb",
    "doc",
    "xls",
    "ppt",
    "rtf",
    "chm",
    "iso",
    "img",
    "vhd",
    "vhdx",
    "zip",
    "rar",
    "7z",
    "gz",
    "tgz",
    "tar",
    "bz2",
  ];
  const dataExt = [
    "csv",
    "tsv",
    "xlsx",
    "xls",
    "json",
    "txt",
    "xml",
    "parquet",
    "avro",
    "orc",
  ];

  let level: FileRisk = "unknown";
  let reason = "";

  if (highRisk.includes(ext)) {
    level = "dangerous";
    reason =
      "Đây là file thực thi hoặc script (.exe, .bat, .vbs, .js, .dll, .apk...). Những file này có thể chạy mã trực tiếp trên máy của bạn.";
  } else if (mediumRisk.includes(ext)) {
    level = "suspicious";
    reason =
      "Đây là file tài liệu hoặc đóng gói (Office cũ/Office có macro, ISO, ZIP, RAR...) – thường được dùng để ẩn mã độc bên trong.";
  } else if (dataExt.includes(ext)) {
    level = "safe";
    reason =
      "Đây là dạng file dữ liệu (CSV, Excel, JSON, TXT...) phù hợp để làm dataset trên OpenDataMarket.";
  } else {
    level = "unknown";
    reason =
      "Đuôi file này không thuộc nhóm dữ liệu phổ biến trên sàn và cũng không phải dạng thực thi điển hình.";
  }

  const sizeLine =
    size > 0
      ? `Kích thước file khoảng **${size} bytes**.`
      : "Không xác định được kích thước file.";

  const header = `Bạn muốn kiểm tra file: **${name}** (kiểu: \`${type}\`, kích thước: ${size} bytes).`;

  let riskLine = "";
  if (level === "dangerous") {
    riskLine =
      "🔴 **Mức độ: NGUY HIỂM (không nên mở)**.\n" +
      "- Không nên chạy file này trực tiếp trên máy dùng cho công việc/thông tin cá nhân.\n" +
      "- Nếu đây không phải file bạn tự tạo hoặc tải từ nguồn thực sự tin cậy, hãy xóa file hoặc chỉ phân tích trong môi trường ảo.\n";
  } else if (level === "suspicious") {
    riskLine =
      "🟠 **Mức độ: NGHI VẤN**.\n" +
      "- Bạn nên quét thêm bằng VirusTotal hoặc phần mềm diệt virus trước khi mở.\n" +
      "- Khi làm dataset, nên ưu tiên các định dạng dữ liệu thuần (.csv, .xlsx, .json) thay vì file nén/tài liệu có macro.\n";
  } else if (level === "safe") {
    riskLine =
      "🟢 **Mức độ: TƯƠNG ĐỐI AN TOÀN VỀ ĐỊNH DẠNG**.\n" +
      "- Đây là loại file dữ liệu phổ biến khi giao dịch dataset trên OpenDataMarket.\n" +
      "- Tuy nhiên, bạn vẫn nên kiểm tra nội dung file và nguồn gửi trước khi sử dụng cho phân tích thật.\n";
  } else {
    riskLine =
      "⚪ **Mức độ: KHÔNG RÕ**.\n" +
      "- Hệ thống không phân loại rõ được đuôi file này. Bạn nên kiểm tra kỹ nguồn gửi và có thể quét thêm bằng công cụ bảo mật nếu thấy nghi ngờ.\n";
  }

  const reply =
    `${header}\n\n${sizeLine}\n\n` +
    `📁 **Phân tích theo đuôi file (.${ext || "không xác định"})**:\n` +
    `${reason}\n\n` +
    `${riskLine}` +
    "Nếu đây là dataset dùng trên OpenDataMarket, bạn nên ưu tiên các file dữ liệu thuần (.csv, .xlsx, .json, .txt) và hạn chế tải lên/tải về các file thực thi hoặc tài liệu có macro.";

  return { level, reply };
}
/* ==================================== */

/* ========= LLM ========= */
async function callLLM(history: any[], message: string) {
  console.log("--- Calling OpenRouter ---");
  console.log("Model:", "openai/gpt-oss-120b:free");

  const resp = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": APP_DOMAIN,
        "X-Title": APP_TITLE,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b:free",
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "您是 OpenDataMarket 資料交易平台的智慧客服助理。\n" +
              "服務原則：\n" +
              "1. 預設使用【繁體中文】（台灣慣用語，例如：您好、資料集、購物車、儲值、新臺幣 NT$、台灣 Pay、臺灣銀行、身分證/居留證）進行專業友善的回覆。\n" +
              "2. 若使用者使用越南語 (Tiếng Việt) 提問，請以親切清楚的越南語回覆，並對齊台灣營運規範（以 NT$ 計價、台灣 Pay / 台灣銀行轉帳、3天代管 Escrow 機制）。\n" +
              "3. 僅回答與本平台相關之問題（資料集內容、買賣流程、帳號安全、訂單、台灣 Pay / ATM 轉帳、檔案安全與防毒分析）。若問及非相關話題，請禮貌婉拒並引導回平台功能。\n" +
              "4. 平台計價單位為新臺幣 (NT$)，不使用越南盾 (VND)。",
          },
          ...history,
          { role: "user", content: message },
        ],
      }),
      cache: "no-store",
    }
  );

  console.log("Response Status:", resp.status);
  const data = await resp.json();

  if (!resp.ok) {
    console.error("OpenRouter Error Data:", data);
  } else {
    console.log("Success! Model used according to OpenRouter:", data.model);
  }

  return (
    data?.choices?.[0]?.message?.content?.trim() ||
    "抱歉，我目前無法理解您的需求 😅 請換個方式再詢問一次。（Mình chưa hiểu ý bạn, bạn hỏi lại giúp mình nha.）"
  );
}
/* ======================= */

/* ========= GIỚI HẠN CHỦ ĐỀ ========= */
const ON_TOPIC_KEYWORDS = [
  "dataset",
  "du lieu",
  "data",
  "san giao dich",
  "opendatamarket",
  "nguoi ban",
  "seller",
  "buyer",
  "nguoi mua",
  "tai khoan",
  "dang nhap",
  "dang ky",
  "ho so",
  "don hang",
  "order",
  "gia",
  "thanh toan",
  "tag",
  "category",
  "cccd",
  "xac minh",
  "kiem duyet",
  "bao mat",
  "link",
  "url",
  "file",
  "virus",
  "scam",
  "lua dao",
  "資料集",
  "數據集",
  "資料",
  "買家",
  "賣家",
  "身分證",
  "居留證",
  "轉帳",
  "儲值",
  "台灣pay",
  "新台幣",
  "訂單",
  "安全",
  "天氣",
  "時間",
  "幾點",
  "氣象",
];

function isOnTopic(msg: string, norm: string) {
  if (
    norm.includes("may gio") ||
    norm.includes("gio hien tai") ||
    norm.includes("gio la bao nhieu") ||
    norm.includes("thoi tiet") ||
    msg.includes("時間") ||
    msg.includes("幾點") ||
    msg.includes("現在幾點") ||
    msg.includes("天氣") ||
    msg.includes("氣象")
  ) {
    return true;
  }
  for (const k of ON_TOPIC_KEYWORDS) {
    if (msg.includes(k) || norm.includes(k)) return true;
  }
  return false;
}
/* ==================================== */

/* ========= HANDLER ========= */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { message, history = [], fileMeta } = body as {
      message: string;
      history?: any[];
      fileMeta?: FileMeta | null;
    };

    const msg = String(message || "").trim();
    const low = normalizeVN(msg);
    const isVN = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(msg) ||
      low.includes("la gi") || low.includes("bao nhieu") || low.includes("nhu the nao");

    // 1) Nếu FE gửi kèm fileMeta → chỉ phân tích đuôi file, không gọi LLM
    if (fileMeta) {
      const { level, reply } = analyzeFileMeta(fileMeta);
      return NextResponse.json({
        reply,
        securityNote: null,
        fileRiskLevel: level,
      });
    }

    // 2) Check URL (VirusTotal)
    let securityNote: string | null = null;
    const url = extractFirstUrl(msg);
    if (url) {
      const vtResult = await checkUrlWithVirusTotal(url);
      securityNote = vtResult.note;
    }

    const makeResponse = (reply: string) =>
      NextResponse.json({ reply, securityNote });

    // 3) Chào
    if (["hi", "hello", "chao", "xin chao"].includes(low) || ["你好", "您好", "嗨", "哈囉"].includes(msg)) {
      return makeResponse(
        isVN
          ? "Chào bạn 👋 Mình là trợ lý của sàn OpenDataMarket (Đài Loan). Bạn muốn hỏi về dataset, tài khoản hay thanh toán Taiwan Pay / ATM?"
          : "您好 👋 我是 OpenDataMarket 智慧資料平台助理。請問今天想了解資料集、會員帳號還是台灣 Pay / ATM 轉帳付款呢？"
      );
    }

    // 4) Giờ
    if (
      low.includes("may gio") ||
      low.includes("gio la bao nhieu") ||
      low.includes("gio la may") ||
      low.includes("gio hien tai") ||
      msg.includes("幾點") ||
      msg.includes("現在幾點") ||
      msg.includes("時間")
    ) {
      return makeResponse(
        isVN
          ? `⏰ Hiện tại giờ Đài Loan (Asia/Taipei) là ${getTWTime()} (${getDayPeriod()}).`
          : `⏰ 目前台灣標準時間 (Asia/Taipei) 為 ${getTWTime()} (${getDayPeriod()})。`
      );
    }

    // 5) Thời tiết
    if (low.includes("thoi tiet") || low.includes("mua ngoai troi") || msg.includes("天氣") || msg.includes("氣象")) {
      const reply = await getWeather(msg);
      return makeResponse(reply);
    }

    // Câu trả lời mẫu có dạng "tiếng Trung\n(tiếng Việt)"
    const makeLocal = (answer: string) => {
      const [zh, vi] = answer.split("\n(");
      return makeResponse(isVN && vi ? vi.replace(/\)$/, "") : zh);
    };
    // Chưa có khoá AI mà câu hỏi khớp nguyên một cụm trong câu hỏi thường gặp thì trả lời luôn
    const exact = API_KEY ? null : searchLocalAnswer(msg, 10);
    if (exact) return makeLocal(exact);

    // 6) Nếu câu hỏi ngoài phạm vi sàn → từ chối
    if (!isOnTopic(msg, low)) {
      const reply = isVN
        ? "Rất tiếc, trợ lý này **chỉ hỗ trợ các câu hỏi liên quan tới sàn OpenDataMarket** (dataset, tài khoản, đơn hàng, thanh toán Taiwan Pay/ATM, bảo mật link/file...). Bạn vui lòng đặt câu hỏi liên quan tới sàn giúp mình nhé."
        : "非常抱歉，本智慧助理**僅支援與 OpenDataMarket 平台相關之諮詢**（資料集、買賣帳號、訂單、台灣 Pay / ATM 轉帳、檔案與連結安全性等）。歡迎詢問平台相關問題！";
      return makeResponse(reply);
    }

    // 7) Chưa có khoá AI: trả lời bằng câu hỏi thường gặp, không nói chuyện cấu hình với khách
    if (!API_KEY) {
      const answer = searchLocalAnswer(msg);
      if (answer) return makeLocal(answer);
      return makeResponse(
        isVN
          ? "Mình chưa trả lời được câu này. Bạn có thể hỏi về cách mua dataset, nạp tiền, đăng ký tài khoản, hoặc gửi câu hỏi ở trang Liên hệ để quản trị viên trả lời."
          : "這個問題我暫時無法回答。您可以詢問如何購買資料集、錢包儲值或註冊帳號，也可以到「聯絡我們」頁面留言，管理員會回覆您。"
      );
    }

    // 8) Gọi AI
    const ai = await callLLM(history, msg);
    return makeResponse(ai);
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      {
        reply: "Có lỗi khi xử lý yêu cầu. Thử lại giúp mình nha!",
        securityNote: null,
      },
      { status: 500 }
    );
  }
}
/* ============================== */
