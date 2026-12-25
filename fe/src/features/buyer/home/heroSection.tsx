"use client";
// components/ui/hero-section.tsx

import { Rocket, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useActiveDatasets } from "@/hooks/dataset/useDataset";
import { marketStats } from "@/lib/datasetStats";

// Animation variants giống file Hero bạn gửi
const fadeUp = {
  hidden: { opacity: 0, y: 50 },
  visible: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, delay },
  }),
};

export function HeroSection() {
  const { locale: language } = useLanguage();

  // Số liệu thật tính từ các dataset đang bán; chưa tải được thì để gạch ngang
  const { data: datasets } = useActiveDatasets();
  const market = marketStats(datasets ?? []);
  const show = (value: string | number | null) => (datasets && value !== null ? String(value) : "—");
  const stats = [
    { value: show(datasets?.length ?? null), label: language === "zh-TW" ? "精選資料集" : "Datasets" },
    { value: show(market.sellers), label: language === "zh-TW" ? "認證賣家" : "Người bán" },
    { value: show(market.purchases), label: language === "zh-TW" ? "累計購買次數" : "Lượt mua" },
    { value: show(market.rating === null ? null : `${market.rating.toFixed(1)} / 5`), label: language === "zh-TW" ? "平均評分" : "Đánh giá trung bình" },
  ];

  const scrollToDatasets = () => {
    const element = document.querySelector("#datasets");
    element?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="home"
      className="min-h-screen flex items-center justify-center relative overflow-hidden pt-16"
    >
      {/* Floating Background Orbs – giữ nguyên */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-20 left-10 w-32 h-32 bg-purple-500/20 rounded-full blur-xl animate-float"></div>
        <div
          className="absolute top-40 right-20 w-48 h-48 bg-green-500/20 rounded-full blur-xl animate-float"
          style={{ animationDelay: "-2s" }}
        ></div>
        <div
          className="absolute bottom-20 left-1/4 w-24 h-24 bg-blue-500/20 rounded-full blur-xl animate-float"
          style={{ animationDelay: "-4s" }}
        ></div>
        <div
          className="absolute top-1/3 right-1/3 w-36 h-36 bg-purple-400/15 rounded-full blur-xl animate-float"
          style={{ animationDelay: "-1s" }}
        ></div>
        <div
          className="absolute bottom-1/3 left-1/2 w-28 h-28 bg-green-400/15 rounded-full blur-xl animate-float"
          style={{ animationDelay: "-3s" }}
        ></div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
        {/* Heading + Subtitle */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.2 }} // chạy lại nhiều lần khi cuộn
          variants={fadeUp}
          custom={0.0}
        >
          <h1 className="font-bold text-5xl sm:text-6xl lg:text-7xl mb-6 leading-tight text-white text-center">
            {language === "zh-TW" ? "台灣首選 " : "Chợ "}
            <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
              {language === "zh-TW" ? "開放資料集" : "Dataset"}
            </span>{" "}
            {language === "zh-TW" ? "交易市集" : "Chất lượng"}
            <br />
            <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(168,85,247,0.6)]">
              {language === "zh-TW" ? "OpenDataMarket 台灣" : "Đài Loan (Taiwan)"}
            </span>
          </h1>

          <p className="text-xl sm:text-2xl text-gray-300 mb-8 max-w-3xl mx-auto">
            {language === "zh-TW"
              ? "探索、評估與購買最優質的商業分析與 AI 訓練資料集。全站採新臺幣 (NT$) 計價，支援台灣 Pay 與 ATM 轉帳，享 3 天代管保障。"
              : "Khám phá, thử nghiệm và mua các tập dữ liệu AI tiên tiến nhất. Thanh toán dễ dàng bằng NT$, Taiwan Pay & ATM chuyển khoản ngân hàng."}
          </p>
        </motion.div>

        {/* CTA Buttons */}
        <motion.div
          className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.2 }}
          variants={fadeUp}
          custom={0.2} // delay nhẹ sau heading
        >
          <Button
            asChild
            size="lg"
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:shadow-purple-500/40 hover:scale-105 transition-all duration-300 px-8 py-4 text-lg cursor-pointer"
          >
            <Link href="/marketplace">
              <Rocket className="mr-2 h-5 w-5" />
              {language === "zh-TW" ? "立即探索市集" : "Khám phá ngay"}
            </Link>
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={scrollToDatasets}
            className="border border-purple-500/30 text-purple-300 hover:bg-purple-500/10 transition-all duration-300 px-8 py-4 text-lg cursor-pointer rounded-lg"
          >
            <Star className="mr-2 h-5 w-5" />
            {language === "zh-TW" ? "精選推薦" : "Dataset nổi bật"}
          </Button>
        </motion.div>

        {/* Stats – đoạn ở dưới, cuộn từ dưới lên sẽ thấy nó trượt lên + hiện dần */}
        <motion.div
          className="grid grid-cols-2 md:grid-cols-4 gap-8 mt-16"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.2 }}
        >
          {stats.map((stat, index) => (
            <motion.div
              key={index}
              variants={fadeUp}
              custom={0.3 + index * 0.15} // từng card delay chút
            >
              <Card className="hover:scale-105 transition-transform duration-300 bg-black/40 backdrop-blur-md border border-purple-500/20 rounded-xl cursor-pointer shadow-lg hover:shadow-purple-500/20">
                <CardContent className="p-6 text-center">
                  <div className="text-3xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(168,85,247,0.45)] mb-2">
                    {stat.value}
                  </div>
                  <div className="text-gray-300">{stat.label}</div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

export default HeroSection;
