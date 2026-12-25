// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

let POST: (req: Request) => Promise<Response>;

beforeAll(async () => {
  delete process.env.OPENROUTER_API_KEY;
  ({ POST } = await import("./route"));
});

const ask = async (message: string) => {
  const res = await POST(new Request("http://x/api/chat", { method: "POST", body: JSON.stringify({ message }) }));
  return (await res.json()).reply as string;
};

describe("chatbot khi chưa có khoá AI", () => {
  it("hỏi cách mua thì trả lời về thanh toán, không phải định nghĩa dataset", async () => {
    expect(await ask("如何購買資料集？")).toContain("儲值至錢包");
  });

  it("hỏi nạp tiền bằng tiếng Việt thì không bị coi là ngoài chủ đề", async () => {
    expect(await ask("Làm sao để nạp tiền vào ví?")).toContain("Taiwan Pay / ATM");
  });

  it("câu ngoài chủ đề vẫn bị từ chối, không lộ tên khoá", async () => {
    const reply = await ask("Bạn có biết hôm nay ăn gì không?");
    expect(reply).toContain("chỉ hỗ trợ");
    expect(reply).not.toMatch(/API_KEY|OPENROUTER/);
  });

  it("hỏi dataset là gì vẫn trả lời định nghĩa", async () => {
    expect(await ask("什麼是資料集")).toContain("數據檔案集合");
  });
});
