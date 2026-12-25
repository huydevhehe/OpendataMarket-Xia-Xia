"use client";

import { tr } from "@/lib/i18n";
import React, { useState } from 'react';
import { useAuth } from '@/hooks/auth/useAuth';
import { FaUser, FaLock, FaPhone, FaWallet, FaUniversity, FaEnvelope } from "react-icons/fa";
import { useLanguage } from '@/context/LanguageContext';
import { toast } from 'sonner';

interface RegisterFormData {
    email: string;
    password: string;
    full_name: string;
    role: string;
    phone_number: string;
    bank_account: string;
    bank_name: string;
    wallet_address: string;
}

export default function RegisterForm() {
    const { t, locale: language } = useLanguage();
    const { register, registerLoading } = useAuth();

    const [formData, setFormData] = useState<RegisterFormData>({
        email: '',
        password: '',
        full_name: '',
        role: 'buyer',
        phone_number: '',
        bank_account: '',
        bank_name: '',
        wallet_address: '',
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        // Kiểm tra số điện thoại Đài Loan nếu có nhập
        if (formData.phone_number.trim()) {
            const taiwanPhonePattern = /^09\d{8}$/;
            if (!taiwanPhonePattern.test(formData.phone_number.trim().replace(/\D/g, ""))) {
                return toast.error(
                    language === "zh-TW"
                        ? "手機號碼格式錯誤 (需為台灣門號 09 開頭之10碼數字，例如：0912345678)。"
                        : "Số điện thoại không hợp lệ (phải là số di động Đài Loan 10 số bắt đầu bằng 09, VD: 0912345678)."
                );
            }
        }

        const dataToSend = {
            ...formData,
            wallet_address: formData.wallet_address.trim() === '' ? null : formData.wallet_address.trim(),
        };

        register(dataToSend);
    };

    const registerFields = [
        { name: "full_name", label: t("auth.fullName"), placeholder: t("auth.fullNamePlaceholder"), icon: <FaUser /> },
        { name: "email", label: t("auth.email"), placeholder: t("auth.emailPlaceholder"), icon: <FaEnvelope />, type: "email" },
        { name: "password", label: t("auth.password"), placeholder: t("auth.passwordPlaceholder"), icon: <FaLock />, type: "password" },
        { name: "phone_number", label: t("auth.phone"), placeholder: t("auth.phonePlaceholder"), icon: <FaPhone /> },
        { name: "bank_name", label: t("auth.bankName"), placeholder: tr("004 臺灣銀行 / 822 中國信託"), icon: <FaUniversity /> },
        { name: "bank_account", label: t("auth.bankAccount"), placeholder: "004-xxxx-xxxxxx", icon: <FaUniversity /> },
        { name: "wallet_address", label: t("auth.walletAddress"), placeholder: "0x...", icon: <FaWallet />, optional: true },
    ];

    return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#302b63] to-[#24243e] px-4 py-8">
            <div className="bg-black/50 backdrop-blur-md border border-purple-700 p-8 md:p-10 rounded-2xl shadow-xl w-full max-w-xl animate-fade-in animate-slide-down text-white">
                <h2 className="text-3xl font-bold text-center mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-green-400">
                    {t("auth.registerTitle")}
                </h2>
                <p className="text-center text-sm text-gray-400 mb-8">
                    {t("auth.registerSubtitle")}
                </p>

                <form onSubmit={handleSubmit} className="space-y-5">
                    {registerFields.map((field) => (
                        <div key={field.name}>
                            <label htmlFor={field.name} className="block text-sm font-medium mb-1">
                                {field.label} {field.optional && <span className="text-xs text-gray-400">{tr("(選填)")}</span>}
                            </label>
                            <div className="flex items-center border border-purple-500 rounded-xl px-3 py-2 bg-gray-900 focus-within:ring-2 focus-within:ring-purple-400">
                                <span className="text-purple-400 mr-2">{field.icon}</span>
                                <input
                                    id={field.name}
                                    name={field.name}
                                    type={field.type || "text"}
                                    value={(formData as any)[field.name]}
                                    onChange={handleChange}
                                    required={!field.optional}
                                    className="w-full bg-transparent text-white outline-none placeholder-gray-500"
                                    placeholder={field.placeholder}
                                />
                            </div>
                        </div>
                    ))}

                    <button
                        type="submit"
                        className="w-full bg-gradient-to-r from-purple-500 to-green-400 hover:from-purple-600 hover:to-green-500 text-white font-semibold py-3 rounded-xl shadow-lg transform transition-all duration-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500"
                        disabled={registerLoading}
                    >
                        {registerLoading
                            ? (language === "zh-TW" ? "帳號註冊中..." : "Đang đăng ký...")
                            : t("auth.registerButton")}
                    </button>
                    <div className="text-center pt-2">
                        <a href="/login" className="text-sm text-purple-400 hover:underline">
                            {t("auth.hasAccount")}
                        </a>
                    </div>
                </form>
            </div>
        </div>
    );
}
