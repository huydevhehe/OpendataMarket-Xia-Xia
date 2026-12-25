"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { zhTW } from "@/locales/zh-TW";
import { vi } from "@/locales/vi";
import { setActiveLocale, type Locale } from "@/lib/i18n";

export type { Locale };

type LanguageContextType = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  toggleLocale: () => void;
  t: (path: string) => string;
};

const LanguageContext = createContext<LanguageContextType>({
  locale: "zh-TW",
  setLocale: () => {},
  toggleLocale: () => {},
  t: (key: string) => key,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // Mặc định luôn là zh-TW (Tiếng Trung Phồn thể Đài Loan)
  const [locale, setLocaleState] = useState<Locale>("zh-TW");
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const saved = localStorage.getItem("app_locale") as Locale;
    if (saved === "vi" || saved === "zh-TW") {
      setLocaleState(saved);
    }
  }, []);

  // Đặt ngay khi vẽ để tr() trong các component con dùng đúng ngôn ngữ
  setActiveLocale(locale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    if (typeof window !== "undefined") {
      localStorage.setItem("app_locale", l);
    }
  };

  const toggleLocale = () => {
    const next = locale === "zh-TW" ? "vi" : "zh-TW";
    setLocale(next);
  };

  // Helper hàm t('nav.home') lấy chuỗi dịch thuật
  const t = (path: string): string => {
    const dict = locale === "vi" ? vi : zhTW;
    const fallbackDict = zhTW;

    const keys = path.split(".");
    let current: any = dict;
    let fallback: any = fallbackDict;

    for (const key of keys) {
      if (current && typeof current === "object" && key in current) {
        current = current[key];
      } else {
        current = undefined;
      }

      if (fallback && typeof fallback === "object" && key in fallback) {
        fallback = fallback[key];
      } else {
        fallback = undefined;
      }
    }

    if (typeof current === "string") return current;
    if (typeof fallback === "string") return fallback;
    return path;
  };

  return (
    <LanguageContext.Provider value={{ locale, setLocale, toggleLocale, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
