"use client";

import { tr } from "@/lib/i18n";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/hooks/auth/useAuth";
import { FaUser, FaLock } from "react-icons/fa";
import { useLanguage } from "@/context/LanguageContext";

interface LoginFormData {
    email: string;
    password: string;
}

export default function LoginForm() {
    const { t, locale: language } = useLanguage();
    const [formData, setFormData] = useState<LoginFormData>({
        email: "",
        password: "",
    });
    const [error, setError] = useState<string | null>(null);

    const { login, loginLoading } = useAuth();

    // Bị khoá giữa chừng thì được đưa về đây kèm ?reason=locked
    useEffect(() => {
        if (new URLSearchParams(window.location.search).get("reason") === "locked") {
            setError(tr("Tài khoản của bạn đã bị khoá. Vui lòng liên hệ quản trị viên để được hỗ trợ."));
        }
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        login(formData);
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#302b63] to-[#24243e] px-4">
            <div className="bg-black/50 backdrop-blur-md border border-purple-700 p-8 md:p-10 rounded-2xl shadow-xl w-full max-w-md animate-fade-in animate-slide-down">
                <h2 className="text-3xl font-bold text-center mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-green-400">
                    {t("auth.loginTitle")}
                </h2>
                <p className="text-center text-sm text-gray-400 mb-8">
                    {t("auth.loginSubtitle")}
                </p>
                <form onSubmit={handleSubmit} className="space-y-6 text-white">
                    <div>
                        <label htmlFor="email" className="block text-sm font-medium mb-1">
                            {t("auth.email")}
                        </label>
                        <div className="flex items-center border border-purple-500 rounded-xl px-3 py-2 bg-gray-900 focus-within:ring-2 focus-within:ring-purple-400">
                            <FaUser className="mr-2 text-purple-400" />
                            <input
                                type="email"
                                id="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                required
                                placeholder={t("auth.emailPlaceholder")}
                                className="w-full bg-transparent text-white outline-none placeholder-gray-400"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="password" className="block text-sm font-medium mb-1">
                            {t("auth.password")}
                        </label>
                        <div className="flex items-center border border-purple-500 rounded-xl px-3 py-2 bg-gray-900 focus-within:ring-2 focus-within:ring-purple-400">
                            <FaLock className="mr-2 text-purple-400" />
                            <input
                                type="password"
                                id="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                required
                                placeholder="••••••••"
                                className="w-full bg-transparent text-white outline-none placeholder-gray-400"
                            />
                        </div>
                    </div>

                    {error && (
                        <p role="alert" className="rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-red-300 text-sm text-center">
                            {error}{" "}
                            <a href="/contact" className="underline">{tr("Liên hệ")}</a>
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loginLoading}
                        className="w-full bg-gradient-to-r from-purple-500 to-green-400 hover:from-purple-600 hover:to-green-500 text-white font-semibold py-3 rounded-xl shadow-lg transform transition-all duration-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500"
                    >
                        {loginLoading
                            ? (language === "zh-TW" ? "登入驗證中..." : "Đang đăng nhập...")
                            : t("auth.loginButton")}
                    </button>
                    <div className="text-center pt-2">
                        <a href="/register" className="text-sm text-purple-400 hover:underline">
                            {t("auth.noAccount")}
                        </a>
                    </div>
                </form>
            </div>
        </div>
    );
}
