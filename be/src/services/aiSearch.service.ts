// be/src/services/aiSearch.service.ts
import { PrismaClient } from "@prisma/client";

import prisma from "../utils/prisma";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const APP_DOMAIN = process.env.APP_DOMAIN || "http://localhost:3000";
const APP_TITLE =
  process.env.APP_TITLE || "OpenDataMarket AI Dataset Helper";

/**
 * Stopwords: các từ chung chung, bỏ đi khi tách từ khóa.
 */
const STOPWORDS = [
  "data",
  "dataset",
  "dữ",
  "liệu",
  "bộ",
  "ai",
  "ml",
  "model",
  "project",
  "tôi",
  "mình",
  "em",
  "anh",
  "chị",
  "ông",
  "bà",
  "con",
  "thằng",
  "mày",
  "tao",
  "cho",
  "với",
  "của",
  "được",
  "không",
  "có",
  "nè",
  "đấy",
  "đó",
  "này",
  "kia",
  "nào",
  "gì",
  "đâu",
  "đang",
  "làm",
  "về",
  "cần",
  "muốn",
  "tìm",
  "xem",
  "hộ",
  "giúp",
  "the",
  "a",
  "an",
  "of",
  "for",
  "about",
  "my",
  "your",
  "our",
  "this",
  "that",
  "giá",
  "trên",
  "dưới",
  "khoảng",
  "tầm",
  "từ",
  "đến",
  "tới",
  "hơn",
  "ít",
  "nhiều",
  "mức",
  "vnd",
  "vnđ",
  "k",
  "ngàn",
  "nghìn",
  "rẻ",
  "mắc",
  "đắt",
  "nhất",
  "bán",
  "chạy",
  "資料",
  "數據",
  "資料集",
  "數據集",
  "我想",
  "我要",
  "請問",
  "請幫",
  "幫我",
  "搜尋",
  "查詢",
  "找",
  "看",
  "價格",
  "元",
  "塊",
  "錢",
  "台幣",
  "新台幣",
  "nt$",
  "twd",
  "以下",
  "以上",
  "之間",
  "推薦",
  "便宜",
  "最新",
];

/**
 * Từ đồng nghĩa Anh ↔ Trung (繁體) ↔ Việt cơ bản để đảm bảo search được
 */
const SYNONYM_MAP: Record<string, string[]> = {
  fruit: ["水果", "trái cây", "hoa quả", "trái"],
  fruits: ["水果", "trái cây", "hoa quả", "trái"],
  vegetable: ["蔬菜", "rau củ", "rau", "thực vật"],
  vegetables: ["蔬菜", "rau củ", "rau", "thực vật"],
  mango: ["芒果", "xoài", "trái xoài"],
  apple: ["蘋果", "táo", "trái táo"],
  orange: ["柳丁", "橘子", "cam", "trái cam"],
  banana: ["香蕉", "chuối", "trái chuối"],
  dragon: ["火龍果", "thanh long"],
  dragonfruit: ["火龍果", "thanh long"],
  finance: ["金融", "財經", "股票", "tai chinh"],
  medical: ["醫療", "健保", "醫學", "y te"],
  weather: ["氣象", "天氣", "降雨", "thoi tiet"],
  traffic: ["交通", "車流", "捷運", "giao thong"],
};

/**
 * Thông tin ràng buộc giá tiền trích từ câu hỏi (NT$ - TWD).
 */
type PriceConstraint = {
  minPrice?: number; // NT$
  maxPrice?: number; // NT$
};

/**
 * Hàm chính: nhận query từ FE, nhờ AI chuẩn hóa từ khóa + trích giá,
 * rồi tìm dataset trong DB, có fallback khi không match đúng giá.
 */
export const searchByQuery = async (rawQuery: string) => {
  const query = (rawQuery || "").trim();

  if (!query) {
    return {
      reply:
        "Bạn hãy mô tả bài toán hoặc loại dataset bạn cần, ví dụ: 'AI nhận diện trái cây từ ảnh'.",
      datasets: [],
    };
  }

  // ===== 0. Phát hiện ý định sắp xếp theo giá (rẻ nhất / mắc nhất) =====
  const q = query.toLowerCase();
  const wantCheapest = q.includes("rẻ nhất") || q.includes("giá rẻ") || q.includes("rẻ tiền") || q.includes("cheapest") || q.includes("lowest price");
  const wantMostExpensive = q.includes("mắc nhất") || q.includes("đắt nhất") || q.includes("giá cao") || q.includes("expensive") || q.includes("highest price");

  if (wantCheapest || wantMostExpensive) {
    const sortOrder = wantCheapest ? "asc" : "desc";
    const sortedDatasets = await prisma.dataset.findMany({
      where: { is_active: true },
      include: {
        seller: { select: { user_id: true, full_name: true } },
        category: true,
        tags: true,
        reviews: true,
      },
      orderBy: { price_vnd: sortOrder },
      take: 9,
    });
    const label = wantCheapest ? "rẻ nhất" : "mắc nhất";
    return {
      reply: `Đây là các dataset có giá ${label} hiện có trên sàn, bạn xem thử nhé!`,
      datasets: sortedDatasets,
    };
  }

  // ===== 1. Tách thông tin ràng buộc giá từ câu hỏi =====
  const priceConstraint = extractPriceConstraint(query);

  // ===== 2. Tách từ khóa thô từ câu người dùng =====
  const baseWords = extractBaseWords(query);

  // ===== 2. Nhờ AI chuẩn hóa / mở rộng từ khóa (đa ngôn ngữ, ngữ nghĩa) =====
  const aiKeywords = await expandKeywordsWithAI(query, baseWords);

  // ===== 3. Gộp baseWords + aiKeywords + synonyms (Anh ↔ Việt) =====
  let allKeywordsSet = new Set<string>();

  // Regex: bỏ từ chỉ là số hoặc số kèm đơn vị (20k, 50000, 30ngàn, 15nghìn...)
  const PRICE_PATTERN = /^\d+(k|ngàn|nghìn|000)?$/i;

  const pushKeyword = (kw: string) => {
    const k = kw.trim();
    if (!k) return;
    if (STOPWORDS.includes(k.toLowerCase())) return;
    if (PRICE_PATTERN.test(k)) return; // bỏ qua token giá tiền
    allKeywordsSet.add(k);
    // thêm synonyms nếu có
    const syns = SYNONYM_MAP[k.toLowerCase()];
    if (syns) {
      for (const s of syns) {
        if (s && !STOPWORDS.includes(s.toLowerCase())) {
          allKeywordsSet.add(s);
        }
      }
    }
  };

  baseWords.forEach(pushKeyword);
  aiKeywords.forEach(pushKeyword);

  const allKeywords = Array.from(allKeywordsSet);
  console.log("--- AI Search Keywords ---", allKeywords);
  console.log("--- Price Constraint ---", priceConstraint);

  // Nếu sau tất cả mà không còn keyword cụ thể VÀ không có giá -> câu hỏi quá chung chung
  if (!allKeywords.length && !priceConstraint.minPrice && !priceConstraint.maxPrice) {
    return {
      reply:
        "Từ khóa bạn nhập hơi chung chung (ví dụ chỉ có 'data' hoặc 'dataset'). " +
        "Bạn thử mô tả rõ hơn loại dữ liệu hoặc bài toán AI bạn cần nhé, ví dụ: 'data trái cây', 'data máy móc', 'AI nhận diện ảnh y tế'…",
      datasets: [],
    };
  }

  // ===== 4. Trích thông tin ràng buộc giá từ câu hỏi =====


  // ===== 5. Tìm dataset trong DB với từ khóa + giá (nếu có) =====
  let datasets = await findDatasetsByKeywords(allKeywords, priceConstraint);
  let relaxedByPrice = false;

  // Nếu có ràng buộc giá nhưng không tìm được gì:
  // -> relax giá (bỏ filter giá, chỉ giữ từ khóa) và gợi ý cho user.
  if (!datasets.length && (priceConstraint.minPrice || priceConstraint.maxPrice)) {
    datasets = await findDatasetsByKeywords(allKeywords, null);
    if (datasets.length) {
      relaxedByPrice = true;
    }
  }

  // ===== 6. Không có dataset phù hợp nào hết =====
  if (!datasets.length) {
    return {
      reply:
        "Rất tiếc, dataset đúng nhu cầu của bạn hiện chưa có trong hệ thống. " +
        "Mình có thể gợi ý các loại dataset khác gần giống, nếu cần bạn hãy mô tả thêm giúp mình nhé.",
      datasets: [],
    };
  }

  // ===== 7. Có dataset → gọi OpenRouter viết câu gợi ý ngắn =====
  const reply = await buildAiReply(
    query,
    allKeywords,
    datasets,
    priceConstraint,
    relaxedByPrice
  );

  return {
    reply,
    datasets,
  };
};

/**
 * Tách các từ khoá cơ bản từ câu query, bỏ stopwords.
 * Ví dụ: "tôi đang làm về data thanh long" -> ["thanh", "long"]
 */
function extractBaseWords(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-zA-Z0-9À-ỹ]+/u)
    .filter((w) => w.length > 2 && !STOPWORDS.includes(w));
}

/**
 * Gọi OpenRouter để:
 *  - Hiểu câu hỏi (tiếng Việt + tiếng Anh),
 *  - Quy về các từ khóa chính (ưu tiên tiếng Việt),
 *  - Mở rộng ngữ nghĩa: fruit -> trái cây, dragon fruit -> thanh long, ...
 *  - Có thể suy luận thêm domain: trái cây, nông nghiệp, hình ảnh, ...
 */
async function expandKeywordsWithAI(
  query: string,
  baseWords: string[]
): Promise<string[]> {
  if (!OPENROUTER_API_KEY) return baseWords;

  try {
    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": APP_DOMAIN,
        "X-Title": APP_TITLE,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b:free",
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content:
              "Bạn là trợ lý chuẩn hóa từ khóa cho hệ thống tìm kiếm dataset. " +
              "Người dùng có thể hỏi bằng tiếng Việt hoặc tiếng Anh. " +
              "Nhiệm vụ của bạn: \n" +
              "1) Hiểu nội dung câu hỏi (ví dụ: 'tôi đang làm về quả thanh long', 'fruit dataset', 'data dragon fruit dưới 20k').\n" +
              "2) Trả về danh sách từ khóa thực sự CÓ NGHĨA (danh từ, tính từ mô tả dữ liệu). \n" +
              "   - TUYỆT ĐỐI LOẠI BỎ: đại từ xưng hô (tao, mày, tôi, bạn, hộ, giúp), động từ chung chung (cho, xem, tìm, lấy), đơn vị tiền tệ (20k, vnd).\n" +
              "   - Ưu tiên TIẾNG VIỆT.\n" +
              "   - Bao gồm khái niệm tổng quát (vd: 'trái cây', 'nông nghiệp', 'y tế', 'giao thông').\n" +
              "3) Nếu câu hỏi không có chủ đề dữ liệu cụ thể (chỉ hỏi về giá hoặc chào hỏi) thì trả về mảng rỗng: {\"keywords\": []}.\n" +
              "4) Chỉ trả về JSON THUẦN theo format: {\"keywords\": [\"...\"]}.",
          },
          {
            role: "user",
            content:
              "Câu hỏi của người dùng là: " +
              query +
              ". Các từ gốc đã tách được là: " +
              JSON.stringify(baseWords),
          },
        ],
      }),
    });

    if (!resp.ok) {
      console.error("expandKeywordsWithAI error:", resp.status);
      return baseWords;
    }

    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content?.trim() || "";

    // Một số model trả JSON trong ```json ...```, nên cần bóc ra.
    const cleaned = content
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    try {
      const parsed = JSON.parse(cleaned);
      const aiKeywords: string[] = Array.isArray(parsed.keywords)
        ? parsed.keywords
        : [];
      return aiKeywords.map((k) => k.trim()).filter(Boolean);
    } catch (err) {
      console.error("expandKeywordsWithAI JSON parse error:", err, content);
      return baseWords;
    }
  } catch (err) {
    console.error("expandKeywordsWithAI exception:", err);
    return baseWords;
  }
}

/**
 * Trích ràng buộc giá từ câu hỏi (hỗ trợ NT$, 元, 塊, 萬, k, dưới/trên, 以下/以上, 到/至).
 * Ví dụ:
 *  - "500元以下", "500塊以下", "低於500", "dưới 500", "under 500" -> maxPrice = 500
 *  - "100元以上", "高於100", "hơn 100", "more than 100"          -> minPrice = 100
 *  - "100到500元", "100 - 500 NT$"                              -> minPrice = 100, maxPrice = 500
 */
function extractPriceConstraint(query: string): PriceConstraint {
  const q = query.toLowerCase();
  const constraint: PriceConstraint = {};

  // 1. Tìm khoảng giá: "100 到 500", "100 至 500", "100 - 500", "từ 100 đến 500"
  const rangeMatch = q.match(/(\d+)\s*(k|萬|万|000)?\s*(?:到|至|đến|tới|-)\s*(\d+)\s*(k|萬|万|000)?/);
  
  if (rangeMatch) {
    let minVal = parseInt(rangeMatch[1], 10);
    const minUnit = rangeMatch[2];
    if (minUnit === "k") minVal *= 1000;
    if (minUnit === "萬" || minUnit === "万") minVal *= 10000;

    let maxVal = parseInt(rangeMatch[3], 10);
    const maxUnit = rangeMatch[4];
    if (maxUnit === "k") maxVal *= 1000;
    if (maxUnit === "萬" || maxUnit === "万") maxVal *= 10000;

    constraint.minPrice = minVal;
    constraint.maxPrice = maxVal;
    return constraint;
  }

  // 2. Tìm một con số đơn lẻ và hướng (dưới/trên, 以下/以上, 低於/高於)
  const numMatch = q.match(/(\d+)\s*(k|萬|万|000)?/);
  if (!numMatch) return {};

  let value = parseInt(numMatch[1], 10);
  const unit = numMatch[2];
  if (unit === "k") value *= 1000;
  if (unit === "萬" || unit === "万") value *= 10000;

  const hasUnder =
    q.includes("以下") ||
    q.includes("低於") ||
    q.includes("小於") ||
    q.includes("dưới") ||
    q.includes("under") ||
    q.includes("less than") ||
    q.includes("<") ||
    q.includes("đến");

  const hasOver =
    q.includes("以上") ||
    q.includes("高於") ||
    q.includes("大於") ||
    q.includes("超過") ||
    q.includes("trên") ||
    q.includes("hơn") ||
    q.includes("ít nhất") ||
    q.includes("từ") ||
    q.includes("greater than") ||
    q.includes("more than") ||
    q.includes(">");

  if (hasUnder && !hasOver) {
    constraint.maxPrice = value;
  } else if (hasOver && !hasUnder) {
    constraint.minPrice = value;
  }

  return constraint;
}

/**
 * Tìm dataset trong DB bằng danh sách từ khóa đã chuẩn hóa + ràng buộc giá (nếu có).
 */
async function findDatasetsByKeywords(
  keywords: string[],
  priceConstraint: PriceConstraint | null
) {
  // Nếu không có từ khóa nhưng có giá, ta chỉ lọc theo giá
  if (!keywords.length) {
    const where: any = { is_active: true };
    if (priceConstraint && (priceConstraint.minPrice || priceConstraint.maxPrice)) {
      where.price_vnd = {};
      if (priceConstraint.minPrice) where.price_vnd.gte = priceConstraint.minPrice;
      if (priceConstraint.maxPrice) where.price_vnd.lte = priceConstraint.maxPrice;
    }
    return prisma.dataset.findMany({
      where,
      include: {
        seller: { select: { user_id: true, full_name: true } },
        category: true,
        tags: true,
        reviews: true,
      },
      orderBy: { created_at: "desc" },
      take: 30,
    });
  }

  // Sử dụng OR để nới lỏng tìm kiếm, giúp dễ ra kết quả gợi ý hơn.
  // Chỉ cần khớp 1 trong các từ khóa là có thể hiện dataset.
  const orConditions = keywords.map((w) => ({
    OR: [
      { title: { contains: w, mode: "insensitive" as const } },
      { description: { contains: w, mode: "insensitive" as const } },
      {
        tags: {
          some: { name: { contains: w, mode: "insensitive" as const } },
        },
      },
    ],
  }));

  const where: any = {
    is_active: true,
    OR: orConditions,
  };

  // Thêm filter giá nếu có
  if (priceConstraint && (priceConstraint.minPrice || priceConstraint.maxPrice)) {
    where.price_vnd = {};
    if (priceConstraint.minPrice) {
      where.price_vnd.gte = priceConstraint.minPrice;
    }
    if (priceConstraint.maxPrice) {
      where.price_vnd.lte = priceConstraint.maxPrice;
    }
  }

  const datasets = await prisma.dataset.findMany({
    where,
    include: {
      seller: { select: { user_id: true, full_name: true } },
      category: true,
      tags: true,
      reviews: true,
    },
    orderBy: { created_at: "desc" },
    take: 30,
  });

  return datasets;
}

/**
 * Gọi OpenRouter để viết 1–2 câu gợi ý ngắn về các dataset đã match.
 * Nếu phải relax điều kiện giá, AI sẽ nói rõ để user hiểu.
 */
async function buildAiReply(
  originalQuery: string,
  keywords: string[],
  datasets: any[],
  priceConstraint: PriceConstraint,
  relaxedByPrice: boolean
): Promise<string> {
  const isVN = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(originalQuery);

  if (!OPENROUTER_API_KEY) {
    if (relaxedByPrice && priceConstraint.maxPrice) {
      return isVN
        ? "Không tìm thấy dataset đúng mức giá bạn yêu cầu, nhưng đây là một số bộ dữ liệu gần nhất về chủ đề này (giá tính theo NT$)."
        : "未找到完全符合您預算條件的資料集，為您推薦以下主題最相關的優質資料集供參考。";
    }
    return isVN
      ? "Đã tìm thấy một số dataset phù hợp với nhu cầu của bạn bên dưới (giá tính theo NT$ Đài Loan)."
      : "已為您找到符合需求的相關資料集，請參考下方列表：";
  }

  const listText = datasets
    .map((d, idx) => {
      const tagNames =
        d.tags?.map((t: { name: string }) => t.name).join(", ") || "";
      return `${idx + 1}. ${d.title} - ${
        d.description ?? ""
      }${tagNames ? ` (標籤: ${tagNames})` : ""} (價格: NT$ ${
        d.price_vnd != null ? Number(d.price_vnd).toLocaleString("zh-TW") : "0"
      } 元)`;
    })
    .join("\n");

  const priceNoteParts: string[] = [];
  if (priceConstraint?.maxPrice) {
    priceNoteParts.push(
      `最高預算約 NT$ ${priceConstraint.maxPrice.toLocaleString("zh-TW")} 元`
    );
  }
  if (priceConstraint?.minPrice) {
    priceNoteParts.push(
      `最低預算約 NT$ ${priceConstraint.minPrice.toLocaleString("zh-TW")} 元`
    );
  }

  const priceText = priceNoteParts.length
    ? priceNoteParts.join(" 且 ")
    : "無明確預算限制";

  const relaxText = relaxedByPrice
    ? "備註：因無完全符合預算條件者，已放寬價格篩選，推薦主題最相近之資料集。"
    : "下方資料集皆符合預算條件（若有指定）。";

  const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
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
            "您是 OpenDataMarket 資料交易平台的智慧推薦助理。\n" +
            "規範：\n" +
            "1. 預設以【繁體中文】回答，語氣專業熱誠，以「為您推薦」或「已為您找到」開頭。\n" +
            "2. 若使用者使用越南語提問，請以親切清楚的越南語回覆。\n" +
            "3. 幣別一律為新臺幣 NT$ (元)，嚴禁使用越盾 VND。\n" +
            "4. 回覆精簡（1至2句話，不超過 50 個字），確認使用者需求並引導檢視下方推薦之資料集清單。\n\n" +
            "已正規化關鍵字: " +
            JSON.stringify(keywords) +
            "\n價格資訊: " +
            priceText +
            "\n" +
            relaxText +
            "\n\n候選資料集列表:\n" +
            listText,
        },
        {
          role: "user",
          content:
            "使用者原始提問: " +
            originalQuery +
            "。請根據以上資料集提供一句精準推薦回覆。",
        },
      ],
    }),
  });

  if (!resp.ok) {
    console.error("buildAiReply error status:", resp.status);
    if (relaxedByPrice && priceConstraint.maxPrice) {
      return isVN
        ? "Không tìm thấy dataset đúng tiêu chí giá bạn đặt ra, nhưng đây là một số bộ dữ liệu gần nhất về chủ đề này."
        : "未找到完全符合預算的資料集，已為您推薦主題最相關之資料集。";
    }
    return isVN
      ? "Đã tìm thấy một số dataset khá phù hợp với nhu cầu của bạn bên dưới."
      : "已為您找到相關度最高之資料集，請參閱下方推薦清單。";
  }

  const data = await resp.json();
  return (
    data?.choices?.[0]?.message?.content?.trim() ||
    (isVN
      ? "Đã tìm thấy một số dataset phù hợp với nhu cầu của bạn bên dưới."
      : "已為您找到符合需求的相關資料集，請參考下方列表。")
  );
}
