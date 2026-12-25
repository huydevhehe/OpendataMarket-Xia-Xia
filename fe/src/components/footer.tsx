"use client";
import { apiError } from "@/lib/apiError";
import api from "@/lib/axios";
import { useEffect, useState } from "react";
import { Brain, Facebook, Twitter, Linkedin, Github, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";

// hiệu ứng fade up đơn giản
const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, delay },
  }),
};

export function Footer() {
  const { locale: language } = useLanguage();

  const productLinks = language === "zh-TW" ? [
    { label: "熱門資料集", href: "/home#datasets" },
    { label: "AI 智慧搜尋", href: "/home#datasets" },
    { label: "市集全覽", href: "/marketplace" },
    { label: "申請賣家資格", href: "/seller/register" },
    { label: "錢包與儲值", href: "/wallet" },
  ] : [
    { label: "Bộ dữ liệu AI", href: "/home#datasets" },
    { label: "Tìm kiếm bằng AI", href: "/home#datasets" },
    { label: "Sàn giao dịch", href: "/marketplace" },
    { label: "Đăng ký Seller", href: "/seller/register" },
    { label: "Ví & Nạp tiền", href: "/wallet" },
  ];

  const supportLinks = language === "zh-TW" ? [
    { label: "平台指南", href: "#docs" },
    { label: "代管機制說明", href: "#escrow" },
    { label: "台灣 Pay 轉帳教學", href: "#taiwanpay" },
    { label: "聯絡我們", href: "/contact" },
    { label: "關於平台", href: "/about" },
  ] : [
    { label: "Tài liệu", href: "#docs" },
    { label: "Cơ chế Escrow", href: "#escrow" },
    { label: "Hướng dẫn Taiwan Pay", href: "#taiwanpay" },
    { label: "Liên hệ", href: "/contact" },
    { label: "Về chúng tôi", href: "/about" },
  ];

  const socialLinks = [
    { icon: Facebook, href: "#", label: "Facebook" },
    { icon: Twitter, href: "#", label: "Twitter" },
    { icon: Linkedin, href: "#", label: "LinkedIn" },
    { icon: Github, href: "#", label: "GitHub" },
  ];

  // --- state cho form ---
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setMsg(null);
    setLoading(true);
    try {
      await api.post("/contact/subscribe", { email });
      // Thư cảm ơn chỉ gửi được khi đã cấu hình Gmail; không gửi được thì đăng ký vẫn đã lưu
      fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => {});
      setMsg({ type: "ok", text: language === "zh-TW" ? "感謝訂閱！有新消息時我們會寄信通知您。" : "Đã ghi nhận! Có tin mới chúng tôi sẽ gửi email cho bạn." });
      setEmail("");
    } catch (err: any) {
      setMsg({ type: "err", text: apiError(err, language === "zh-TW" ? "發生錯誤，請稍後重試。" : "Có lỗi, thử lại sau.") });
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.footer
      className="bg-transparent py-10 border-t border-purple-600/20"
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: false, amount: 0.3 }} // kéo tới footer là trồi lên
      transition={{ duration: 0.8 }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Grid */}
        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.3 }}
        >
          {/* Company */}
          <motion.div variants={fadeUp} custom={0}>
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                <Brain className="h-5 w-5 text-white" />
              </div>
              <span className="font-bold text-lg text-white">
                OpenDataMarket
              </span>
            </div>

            <p className="text-gray-400 text-sm leading-relaxed mb-4">
              {language === "zh-TW"
                ? "台灣高品質開放資料集市集平台，安全連結數據買方與認證賣方，支援新臺幣 NT$ 與台灣 Pay。"
                : "Nền tảng giao dịch datasets hàng đầu Đài Loan, kết nối các nhà phát triển & người dùng dữ liệu."}
            </p>

            <div className="flex space-x-3">
              {socialLinks.map((s, i) => (
                <a
                  key={i}
                  href={s.href}
                  aria-label={s.label}
                  className="w-9 h-9 bg-white/5 border border-white/10 backdrop-blur rounded-lg flex items-center justify-center hover:border-purple-500/40 hover:text-purple-400 transition"
                >
                  <s.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </motion.div>

          {/* Product */}
          <motion.div variants={fadeUp} custom={0.1}>
            <h4 className="font-semibold text-white mb-4">
              {language === "zh-TW" ? "平台產品" : "Sản phẩm"}
            </h4>
            <ul className="space-y-2">
              {productLinks.map((l, i) => (
                <li key={i}>
                  <a
                    href={l.href}
                    className="text-gray-400 hover:text-purple-400 text-sm transition"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Support */}
          <motion.div variants={fadeUp} custom={0.2}>
            <h4 className="font-semibold text-white mb-4">
              {language === "zh-TW" ? "支援與指南" : "Hỗ trợ"}
            </h4>
            <ul className="space-y-2">
              {supportLinks.map((l, i) => (
                <li key={i}>
                  <a
                    href={l.href}
                    className="text-gray-400 hover:text-purple-400 text-sm transition"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Subscribe */}
          <motion.div variants={fadeUp} custom={0.3}>
            <h4 className="font-semibold text-white mb-4">
              {language === "zh-TW" ? "訂閱新資料集" : "Nhận thông báo"}
            </h4>
            <p className="text-gray-400 text-sm mb-3">
              {language === "zh-TW" ? "第一時間掌握最新上架之高價值資料" : "Cập nhật dataset mới nhất"}
            </p>

            <form onSubmit={handleNewsletterSubmit} className="space-y-2">
              <Input
                type="email"
                placeholder="email@example.com"
                className="bg-white/5 border border-purple-500/30 text-white placeholder-gray-400"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:shadow-lg hover:shadow-purple-500/40 transition disabled:opacity-60"
              >
                <Send className="mr-2 h-4 w-4" />
                {loading
                  ? (language === "zh-TW" ? "發送中..." : "Đang gửi...")
                  : (language === "zh-TW" ? "立即訂閱" : "Đăng ký")}
              </Button>

              {msg && (
                <p
                  className={`text-xs ${
                    msg.type === "ok" ? "text-green-400" : "text-red-400"
                  }`}
                >
                  {msg.text}
                </p>
              )}
            </form>
          </motion.div>
        </motion.div>

        {/* Bottom */}
        <motion.div
          className="border-t border-purple-500/10 pt-6 flex flex-col md:flex-row justify-between items-center text-sm text-gray-500"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <span>© 2025 OpenDataMarket (Taiwan). All rights reserved.</span>
          <div className="flex space-x-6 mt-3 md:mt-0">
            <a className="hover:text-purple-400 transition" href="#terms">
              {language === "zh-TW" ? "服務條款" : "Điều khoản"}
            </a>
            <a className="hover:text-purple-400 transition" href="#privacy">
              {language === "zh-TW" ? "隱私政策" : "Bảo mật"}
            </a>
            <a className="hover:text-purple-400 transition" href="#cookies">
              Cookies
            </a>
          </div>
        </motion.div>
      </div>
    </motion.footer>
  );
}
export default Footer;