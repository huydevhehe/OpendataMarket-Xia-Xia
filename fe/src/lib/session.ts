import globalAxios from "axios";
import Cookies from "js-cookie";
import api from "./axios";
import { API_BASE } from "./apiBase";

const KEY = "accessToken";

export function getToken(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(KEY) || Cookies.get(KEY) || "";
}

export function saveSession(token: string) {
  localStorage.setItem(KEY, token);
  Cookies.set(KEY, token, { expires: 7, path: "/", sameSite: "Lax" });
}

/** Xoá mọi nơi lưu đăng nhập. Sót một nơi là người sau trên cùng máy vẫn vào được tài khoản. */
export function clearSession() {
  localStorage.removeItem(KEY);
  Cookies.remove(KEY, { path: "/" });
}

export function logoutAndRedirect(path = "/login") {
  clearSession();
  window.location.href = path;
}

const isLocked = (status?: number, body?: any) => status === 403 && body?.code === "ACCOUNT_LOCKED";

const kickOut = () => {
  clearSession();
  if (window.location.pathname !== "/login") window.location.replace("/login?reason=locked");
};

let installed = false;

/** Gọi một lần khi mở web: tự kèm mã đăng nhập, và đưa về trang đăng nhập kèm lý do nếu tài khoản bị khoá giữa chừng */
export function setupApiClient() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  api.interceptors.request.use((config: any) => {
    const token = getToken();
    if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  for (const client of [api, globalAxios]) {
    client.interceptors.response.use((res: any) => res, (err: any) => {
      if (isLocked(err?.response?.status, err?.response?.data)) kickOut();
      return Promise.reject(err);
    });
  }

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const res = await originalFetch(input, init);
    if (res.status === 403 && res.url.startsWith(API_BASE)) {
      const body = await res.clone().json().catch(() => null);
      if (isLocked(res.status, body)) kickOut();
    }
    return res;
  };
}
