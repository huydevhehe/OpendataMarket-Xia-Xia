import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSubmitLock } from "@/hooks/useSubmitLock";
import { API_BASE, assetUrl } from "./apiBase";
import { apiError, CONNECTION_ERROR } from "./apiError";
import { mergeMessage } from "./chatMessages";
import { copyText } from "./copyText";
import { isFreeDataset, marketStats } from "./datasetStats";
import { downloadDataset, fileNameFrom } from "./downloadDataset";
import { setActiveLocale, tr } from "./i18n";
import api from "./axios";
import { getDatasetBySellerId } from "@/services/datasetService";
import { clearSession, getToken, saveSession, setupApiClient } from "./session";

const json = (body: unknown, status: number) => {
  const res = new Response(JSON.stringify(body), { status });
  Object.defineProperty(res, "url", { value: `${API_BASE}/x` });
  return res;
};

beforeEach(() => clearSession());
afterEach(() => vi.restoreAllMocks());

describe("địa chỉ ảnh", () => {
  it("ghép với backend hiện tại, kể cả khi DB lưu địa chỉ của máy cũ", () => {
    expect(assetUrl("/upload/thumbnails/a.png")).toBe(`${API_BASE}/upload/thumbnails/a.png`);
    expect(assetUrl("http://may-cu:3001/upload/seller/a.png")).toBe(`${API_BASE}/upload/seller/a.png`);
    expect(assetUrl("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
    expect(assetUrl(null)).toBe("/placeholder.png");
  });
});

describe("phiên đăng nhập", () => {
  it("đăng xuất xoá cả localStorage và cookie", () => {
    saveSession("abc");
    expect(document.cookie).toContain("accessToken=abc");
    clearSession();
    expect(getToken()).toBe("");
    expect(document.cookie).not.toContain("accessToken");
  });

  it("API báo tài khoản bị khoá thì phiên bị xoá, lỗi 403 khác thì không", async () => {
    const reply = vi.fn();
    window.fetch = reply as any;
    setupApiClient();
    window.history.replaceState(null, "", "/login"); // jsdom không chuyển trang thật
    saveSession("abc");
    reply.mockResolvedValueOnce(json({ error: "Không có quyền" }, 403));
    await window.fetch("x");
    expect(getToken()).toBe("abc");
    reply.mockResolvedValueOnce(json({ code: "ACCOUNT_LOCKED" }, 403));
    await window.fetch("x");
    expect(getToken()).toBe("");
  });
});

describe("thông báo lỗi", () => {
  afterEach(() => setActiveLocale("zh-TW"));

  it("phân biệt mất kết nối với lỗi máy chủ trả về", () => {
    for (const locale of ["vi", "zh-TW"] as const) {
      setActiveLocale(locale);
      expect(apiError({ isAxiosError: true, message: "Network Error" }, "x")).toBe(tr(CONNECTION_ERROR));
      expect(apiError(new TypeError("Failed to fetch"), "x")).toBe(tr(CONNECTION_ERROR));
      expect(apiError({ isAxiosError: true, response: { data: { error: "Email đã tồn tại" } } }, "x")).toBe(tr("Email đã tồn tại"));
      expect(apiError({ isAxiosError: true, message: "Request failed 500", response: { data: "" } }, "x")).toBe("x");
      expect(apiError({ error: "Sai" }, "x")).toBe("Sai");
    }
    setActiveLocale("vi");
    expect(tr(CONNECTION_ERROR)).toBe(CONNECTION_ERROR);
    setActiveLocale("zh-TW");
    expect(tr(CONNECTION_ERROR)).toBe("無法連線到伺服器，請檢查網路後再試一次。");
  });
});

describe("tải dataset", () => {
  it("gửi mã đăng nhập ở header, không để trên địa chỉ", async () => {
    saveSession("bi-mat");
    const fetchMock = vi.fn().mockResolvedValue(json({ error: "Bạn chưa mua dataset này" }, 403));
    vi.stubGlobal("fetch", fetchMock);
    await expect(downloadDataset("d 1")).rejects.toThrow("Bạn chưa mua dataset này");
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}/dataset/d%201/download`);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer bi-mat");
    vi.unstubAllGlobals();
  });

  it("đọc tên file tiếng Trung", () => {
    expect(fileNameFrom(`attachment; filename="??.csv"; filename*=UTF-8''%E5%8F%B0%E7%81%A3.csv`, "x")).toBe("台灣.csv");
    expect(fileNameFrom('attachment; filename="a b.csv"', "x")).toBe("a b.csv");
    expect(fileNameFrom(null, "x.csv")).toBe("x.csv");
  });
});

describe("gộp tin chat", () => {
  const msg = (id: string, content = "hi", is_pending = false) => ({ id, content, is_pending });
  it("một tin nhận qua hai sự kiện chỉ hiện một lần", () => {
    const pending = [msg("1", "cũ"), msg("tam", "hi", true)];
    const once = mergeMessage(pending, msg("2"));
    expect(once.map((m) => m.id)).toEqual(["1", "2"]);
    expect(mergeMessage(once, msg("2"))).toHaveLength(2);
    expect(mergeMessage(once, msg("3"))).toHaveLength(3);
  });
});

describe("số liệu dataset", () => {
  it("lấy sao và lượt mua thật", () => {
    const list = [
      { seller_id: "a", reviews: [{ rating: 5 }, { rating: 4 }], _count: { orders: 3 } },
      { seller_id: "a", reviews: [], _count: { orders: 1 } },
      { seller_id: "b" },
    ] as any;
    expect(marketStats(list)).toEqual({ rating: 4.5, reviewCount: 2, purchases: 4, sellers: 2 });
    expect(marketStats([])).toEqual({ rating: null, reviewCount: 0, purchases: 0, sellers: 0 });
  });
  it("giá trống là miễn phí", () => {
    expect(isFreeDataset({ price_vnd: 0, price_eth: null })).toBe(true);
    expect(isFreeDataset({ price_vnd: 100, price_eth: null })).toBe(false);
  });
});

describe("chống bấm đúp", () => {
  it("bấm hai lần liền chỉ gửi một, gửi lỗi thì bấm lại được, xong rồi thì khoá luôn", async () => {
    const { result } = renderHook(() => useSubmitLock());
    const fail = vi.fn().mockResolvedValue(false);
    await act(async () => void (await Promise.all([result.current(fail), result.current(fail)])));
    expect(fail).toHaveBeenCalledTimes(1);
    const ok = vi.fn().mockResolvedValue(true);
    await act(async () => void (await result.current(ok)));
    await act(async () => void (await result.current(ok)));
    expect(ok).toHaveBeenCalledTimes(1);
  });
});

describe("sao chép", () => {
  it("vẫn chép được khi trang không phải https", async () => {
    Object.defineProperty(window, "isSecureContext", { value: false, configurable: true });
    const exec = vi.fn().mockReturnValue(true);
    document.execCommand = exec;
    expect(await copyText("ODM12345678")).toBe(true);
    expect(exec).toHaveBeenCalledWith("copy");
  });
});

describe("dataset của người bán", () => {
  it("backend bọc trong { message, data } thì vẫn trả về mảng cho trang thống kê", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { message: "ok", data: [{ dataset_id: "d1" }] } } as any);
    expect(await getDatasetBySellerId("s1")).toEqual([{ dataset_id: "d1" }]);
  });
});
