// be/src/services/sellerVerificationAi.service.ts
import axios from "axios";
import fs from "fs";
import path from "path";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_BASE_URL =
  process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";

if (!OPENROUTER_API_KEY) {
  console.warn(
    "[SellerVerificationAI] Thiếu biến môi trường OPENROUTER_API_KEY – AI sẽ không chạy, ai_score/ai_analysis sẽ để trống."
  );
}

export type SellerVerificationAIInput = {
  full_name: string;
  id_number: string;
  phone_number?: string | null;
  bank_name: string;
  bank_user_name: string;
  bank_account: string;
  shop_description?: string | null;
  front_image_url: string;
  back_image_url: string;
};

export type SellerVerificationAIResult = {
  score: number | null;
  analysis: string | null;
};

/**
 * Gọi OpenRouter để đánh giá hồ sơ Seller:
 *  - Nhìn (hoặc ít nhất là tham chiếu) 2 ảnh CCCD: front_image_url, back_image_url
 *  - So sánh với thông tin form
 *  - Trả về:
 *      + score: 0–100
 *      + analysis: đoạn ghi chú tiếng Việt cho Admin
 */
export async function runSellerVerificationAI(
  input: SellerVerificationAIInput
): Promise<SellerVerificationAIResult> {
  if (!OPENROUTER_API_KEY) {
    return {
      score: null,
      analysis:
        "AI 智慧審核模組尚未配置 (缺少 OPENROUTER_API_KEY)。請管理員於後端環境變數中設定。",
    };
  }

  const systemPrompt = `
您是 OpenDataMarket 資料交易平台的「賣家身分認證智慧審查 AI 助手」。

主要審查任務：
1) 評估賣家申請人所提供資訊之真實性與合規度。
2) 比對所上傳的「中華民國國民身分證」或「外僑居留證 (ARC)」正反面照片，與表單填寫之資料：真實姓名、身分證字號/居留證號、銀行帳戶資料、商店描述。
3) 身分證字號格式應符合台灣規範 (1碼大寫英文字母 + 9碼數字)。
4) 評定信心/信用分數 (0–100 分，80分以上為極可信)，並撰寫簡潔專業的「繁體中文」分析筆記供管理員參考。

重要要求：
- 必須僅回傳符合下列格式的標準 JSON 字串，不得包含多餘說明文字：

{
  "score": 0-100,
  "analysis": "string, 必須以繁體中文撰寫，包含：1. 證件照片清晰度與真偽初步判斷 2. 姓名及身分證號比對結果 3. 撥款銀行帳戶合理性 4. 審核建議：【建議通過】/【需人工覆核】/【建議拒絕】"
}
  `.trim();

  const textPrompt = `
賣家申請人填寫之資料：

- 真實姓名: ${input.full_name}
- 身分證字號/居留證號: ${input.id_number}
- 聯絡手機: ${input.phone_number || "(未填寫)"}
- 撥款銀行: ${input.bank_name}
- 銀行戶名: ${input.bank_user_name}
- 銀行帳號: ${input.bank_account}
- 賣家專營領域/商店描述: ${input.shop_description || "(未填寫)"}

請核對上述資料與所附的中華民國國民身分證/居留證（正面與反面）照片。
注意事項：請僅以繁體中文依照規定的 JSON Schema 格式回傳，不得加入任何多餘前綴或結尾。
`.trim();

  // Chuyển URL ảnh nội bộ (localhost) thành chuỗi Base64 để AI có thể đọc
  function urlToBase64(imgUrl: string): string {
    try {
      if (imgUrl.includes("localhost") || imgUrl.startsWith("/upload")) {
        let pathname = imgUrl;
        if (imgUrl.startsWith("http")) pathname = new URL(imgUrl).pathname;
        // Chỉ đọc file trong thư mục ảnh seller (chặn path traversal)
        const localPath = path.join(__dirname, "../../public/upload/seller", path.basename(pathname));
        if (fs.existsSync(localPath)) {
          const ext = path.extname(localPath).substring(1).toLowerCase();
          const mime = ext === "jpg" ? "jpeg" : ext;
          const b64 = fs.readFileSync(localPath, "base64");
          console.log(`[SellerAI] Đã đọc thành công file ảnh: ${localPath}`);
          return `data:image/${mime};base64,${b64}`;
        } else {
          console.log(`[SellerAI] Không tìm thấy file ảnh tại: ${localPath}`);
        }
      }
    } catch (e) {
      console.warn("[SellerAI] Lỗi đọc ảnh base64:", e);
    }
    return imgUrl;
  }

  const payload = {
    // Đã đổi sang Gemini 2.5 Flash: Đọc ảnh CCCD tiếng Việt cực nét, thông minh và cực kỳ ổn định.
    model: "google/gemini-2.5-flash", 
    response_format: { type: "json_object" as const },
    max_tokens: 500,
    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: [
          { type: "text", text: textPrompt },
          {
            type: "image_url",
            image_url: { url: urlToBase64(input.front_image_url) },
          },
          {
            type: "image_url",
            image_url: { url: urlToBase64(input.back_image_url) },
          },
        ],
      },
    ],
  };

  console.log(`[SellerAI] Bắt đầu gọi OpenRouter API với model: ${payload.model}...`);
  try {
    const res = await axios.post(
      `${OPENROUTER_BASE_URL}/chat/completions`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:3001",
          "X-Title": "OpenDataMarket Seller Verification",
        },
        timeout: 30000,
      }
    );

    console.log("[SellerAI] Đã nhận được phản hồi từ AI!");
    
    const msg = res.data?.choices?.[0]?.message;
    let raw = msg?.content;

    let jsonText: string;
    if (typeof raw === "string") {
      jsonText = raw;
    } else if (Array.isArray(raw)) {
      jsonText = raw
        .filter((p: any) => p.type === "text" && typeof p.text === "string")
        .map((p: any) => p.text)
        .join("\n");
    } else {
      jsonText = JSON.stringify(raw);
    }

    let parsed: any;
    try {
      parsed = JSON.parse(jsonText);
      console.log(`[SellerAI] Phân tích thành công! Điểm: ${parsed.score}`);
    } catch (err) {
      console.error("[SellerAI] Không parse được JSON. Lỗi:", err);
      console.error("[SellerAI] Dữ liệu Raw AI trả về:", jsonText);
      return {
        score: null,
        analysis:
          "AI trả về dữ liệu không đúng định dạng JSON. Vui lòng kiểm tra lại cấu hình model/prompt.",
      };
    }

    const score =
      typeof parsed.score === "number"
        ? Math.max(0, Math.min(100, Math.round(parsed.score)))
        : null;

    const analysis =
      typeof parsed.analysis === "string"
        ? parsed.analysis
        : "AI không trả về trường 'analysis'.";

    return {
      score,
      analysis,
    };

  } catch (apiError: any) {
    console.error("[SellerAI] ❌ Lỗi khi gọi OpenRouter API:");
    if (apiError.response) {
      console.error(" - Status:", apiError.response.status);
      console.error(" - Data:", JSON.stringify(apiError.response.data, null, 2));
    } else {
      console.error(" - Message:", apiError.message);
    }
    return {
      score: null,
      analysis: "Lỗi kết nối tới AI. Vui lòng kiểm tra terminal backend.",
    };
  }
}
