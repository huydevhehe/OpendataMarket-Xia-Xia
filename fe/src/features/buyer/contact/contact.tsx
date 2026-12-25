"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Send, Mail, User } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/axios";
import { apiError } from "@/lib/apiError";
import { useSubmitLock } from "@/hooks/useSubmitLock";

export default function ContactPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const lock = useSubmitLock();

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        lock(async () => {
            setLoading(true);
            setSubmitted(false);
            try {
                await api.post("/contact", { name, email, message });
                setSubmitted(true);
                setName("");
                setEmail("");
                setMessage("");
            } catch (err) {
                toast.error(apiError(err, tr("Chưa gửi được tin nhắn, vui lòng thử lại.")));
            } finally {
                setLoading(false);
            }
        });
    };

    return (
        <div className="min-h-screen from-slate-950 via-slate-900 to-slate-950 py-24 px-4 sm:px-6 lg:px-8 text-gray-200">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="text-center mb-12">
                    <div className="flex justify-center mb-4">
                        <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-green-500 rounded-lg flex items-center justify-center">
                            <Mail className="text-white w-6 h-6" />
                        </div>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-bold mb-2 gradient-text">
                        {tr("Liên hệ với chúng tôi")}
                    </h1>
                    <p className="text-gray-400 text-base sm:text-lg">
                        {tr("Bạn có thắc mắc, góp ý hay muốn hợp tác? Hãy điền thông tin bên dưới và chúng tôi sẽ liên hệ sớm nhất.")}
                    </p>
                </div>

                {/* Form Card */}
                <div className="bg-slate-900/80 backdrop-blur-md p-8 rounded-2xl shadow-lg">
                    {submitted && (
                        <div className="mb-6 p-4 bg-green-600 text-white rounded-lg text-center">
                            {tr("Cảm ơn bạn! Chúng tôi đã nhận được thông tin của bạn.")}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                            <Input
                                id="name"
                                type="text"
                                placeholder={tr("Họ và tên")}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                                maxLength={100}
                                className="pl-10 bg-slate-800 border-gray-600 focus:border-purple-500"
                            />
                        </div>

                        <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                            <Input
                                id="email"
                                type="email"
                                placeholder="email@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                maxLength={100}
                                className="pl-10 bg-slate-800 border-gray-600 focus:border-purple-500"
                            />
                        </div>

                        <Textarea
                            id="message"
                            placeholder={tr("Nhập tin nhắn của bạn...")}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            required
                            rows={5}
                            maxLength={4000}
                            className="bg-slate-800 border-gray-600 focus:border-purple-500"
                        />

                        <Button
                            type="submit"
                            className="flex items-center justify-center gap-2 w-full bg-gradient-to-r from-purple-500 to-green-500 hover:shadow-lg transition-all"
                            disabled={loading}
                        >
                            <Send className="h-4 w-4" />
                            {loading ? tr("Đang gửi...") : tr("Gửi tin nhắn")}
                        </Button>
                    </form>
                </div>
            </div>
        </div>
    );
}
