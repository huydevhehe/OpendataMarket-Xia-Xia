// be/src/services/aiSearch.service.ts
import prisma from "../utils/prisma";
import { extractKeywords } from "./searchKeywords";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const APP_DOMAIN = process.env.APP_DOMAIN || "http://localhost:3000";
const APP_TITLE =
  process.env.APP_TITLE || "OpenDataMarket AI Dataset Helper";

/**
 * Thông tin ràng buộc giá tiền trích từ câu hỏi (NT$ - TWD).
 */
type PriceConstraint = {
  minPrice?: number; // NT$
  maxPrice?: number; // NT$
};

const datasetInclude = {
  seller: { select: { user_id: true, full_name: true } },
  category: true,
  tags: true,
  reviews: true,
  _count: { select: { orders: { where: { status: "completed" as const } } } },
};

const isVietnamese = (text: string) => /[ăâđêôơưàáạảãầấậẩẫằắặẳẵèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/i.test(text);

/**
 * Hàm chính: tách chủ đề + mức giá từ câu hỏi (có khoá AI thì nhờ AI mở rộng từ khoá),
 * rồi tìm dataset trong DB. Không có đúng mức giá thì gợi ý cùng chủ đề và nói rõ điều đó.
 */
export const searchByQuery = async (rawQuery: string, locale?: string) => {
  const query = (rawQuery || "").trim();
  const vi = isVietnamese(query) || (locale === "vi" && !/[\u3400-\u9fff]/.test(query));
  const say = (viText: string, zhText: string) => (vi ? viText : zhText);

  if (!query) {
    return {
      reply: say(
        "Bạn hãy mô tả bài toán hoặc loại dataset bạn cần, ví dụ: 'dữ liệu du lịch dưới 500'.",
        "請描述您需要的資料集類型，例如：「500 元以下旅遊資料」。",
      ),
      datasets: [],
    };
  }

  const q = query.toLowerCase();
  const keywords = await expandKeywordsWithAI(query, extractKeywords(query));
  const has = (...words: string[]) => words.some((w) => q.includes(w));
  const wantCheapest = has("rẻ nhất", "giá rẻ", "rẻ tiền", "cheapest", "lowest price", "最便宜", "便宜");
  const wantMostExpensive = has("mắc nhất", "đắt nhất", "giá cao", "expensive", "highest price", "最貴");

  if (wantCheapest || wantMostExpensive) {
    const datasets = await prisma.dataset.findMany({
      where: { is_active: true, ...(keywords.length ? matchKeywords(keywords) : {}) },
      include: datasetInclude,
      orderBy: { price_vnd: wantCheapest ? "asc" : "desc" },
      take: 9,
    });
    if (datasets.length) {
      return {
        reply: say(
          `Đây là các dataset ${wantCheapest ? "rẻ nhất" : "đắt nhất"} phù hợp với yêu cầu của bạn.`,
          `為您列出符合需求且價格${wantCheapest ? "最低" : "最高"}的資料集。`,
        ),
        datasets,
      };
    }
  }

  const priceConstraint = extractPriceConstraint(query);
  const hasPrice = !!(priceConstraint.minPrice || priceConstraint.maxPrice);

  if (!keywords.length && !hasPrice) {
    return {
      reply: say(
        "Từ khóa bạn nhập hơi chung chung. Bạn thử nói rõ chủ đề cần tìm, ví dụ: 'du lịch', 'dân số', 'thời tiết'.",
        "您輸入的關鍵字較籠統，請說明想找的主題，例如：「旅遊」、「人口」、「氣象」。",
      ),
      datasets: [],
    };
  }

  let datasets = await findDatasetsByKeywords(keywords, priceConstraint);
  let relaxedByPrice = false;
  // Đúng chủ đề nhưng không có mức giá đó: bỏ điều kiện giá và nói rõ cho người dùng
  if (!datasets.length && hasPrice && keywords.length) {
    datasets = await findDatasetsByKeywords(keywords, null);
    relaxedByPrice = datasets.length > 0;
  }

  if (!datasets.length) {
    return {
      reply: say(
        "Rất tiếc, hiện chưa có dataset đúng với yêu cầu của bạn. Bạn thử đổi từ khóa hoặc mức giá nhé.",
        "很抱歉，目前沒有符合您需求的資料集，請嘗試更換關鍵字或價格範圍。",
      ),
      datasets: [],
    };
  }

  const reply = await buildAiReply(query, keywords, datasets, priceConstraint, relaxedByPrice, vi);
  return { reply, datasets };
};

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
      return [...new Set([...baseWords, ...aiKeywords.map((k) => String(k).trim()).filter(Boolean)])];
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

const matchKeywords = (keywords: string[]) => ({
  OR: keywords.flatMap((w) => {
    const contains = { contains: w, mode: "insensitive" as const };
    return [
      { title: contains },
      { description: contains },
      { tags: { some: { name: contains } } },
      { category: { name: contains } },
    ];
  }),
});

/** Tìm dataset khớp chủ đề và nằm trong khoảng giá; khớp nhiều từ khoá hơn thì xếp trước. */
async function findDatasetsByKeywords(keywords: string[], price: PriceConstraint | null) {
  const datasets = await prisma.dataset.findMany({
    where: {
      is_active: true,
      ...(keywords.length ? matchKeywords(keywords) : {}),
      ...(price?.minPrice || price?.maxPrice
        ? {
            price_vnd: {
              ...(price.minPrice ? { gte: price.minPrice } : {}),
              ...(price.maxPrice ? { lte: price.maxPrice } : {}),
            },
          }
        : {}),
    },
    include: datasetInclude,
    orderBy: { created_at: "desc" },
    take: 30,
  });
  const score = (d: (typeof datasets)[number]) => {
    const text = [d.title, d.description, d.category?.name, ...d.tags.map((t) => t.name)].join(" ").toLowerCase();
    return keywords.filter((w) => text.includes(w.toLowerCase())).length;
  };
  return datasets.sort((a, b) => score(b) - score(a));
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
  relaxedByPrice: boolean,
  isVN: boolean
): Promise<string> {
  if (!OPENROUTER_API_KEY) {
    if (relaxedByPrice) {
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
    if (relaxedByPrice) {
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
