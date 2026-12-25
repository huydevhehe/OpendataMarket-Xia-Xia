"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { Brain } from "lucide-react";
import { motion } from "framer-motion";

// Animation variants
const fadeUp = {
    hidden: { opacity: 0, y: 40 },
    show: { opacity: 1, y: 0, transition: { duration: 0.8 } }
};

const fadeIn = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { duration: 0.8 } }
};

export default function AboutPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    return (
        <div className="min-h-screen text-gray-200 py-24 px-4 sm:px-6 lg:px-8 relative overflow-hidden">

            {/* PARALLAX BACKGROUND */}
            <div className="absolute inset-0 bg-[url('/bg/stars.png')] opacity-20 bg-cover bg-center pointer-events-none" />

            <motion.div
                initial="hidden"
                animate="show"
                className="relative z-10 max-w-7xl mx-auto"
            >

                {/* HEADER */}
<motion.div variants={fadeUp} className="mb-20 text-center">

    {/* Icon logo */}
    <div className="flex justify-center mb-4">
        <div className="
            w-16 h-16 
            bg-gradient-to-br from-[#E947FF] to-[#9B4DFF]
            rounded-2xl flex items-center justify-center
            shadow-[0_0_25px_rgba(233,71,255,0.7)]
        ">
            <Brain className="text-white w-8 h-8" />
        </div>
    </div>

    {/* Title */}
    <h1 className="
        text-5xl font-extrabold mb-4 
        bg-gradient-to-r from-[#E947FF] to-[#9B4DFF]
        text-transparent bg-clip-text
    ">
        {tr("Về OpenDataMarket")}
    </h1>

    {/* Subtitle */}
    <p className="text-gray-300 text-lg max-w-4xl mx-auto text-center">
        {tr("Một nền tảng giao dịch dữ liệu phi tập trung, hướng đến sự minh bạch, an toàn và thúc đẩy sáng tạo cho cộng đồng AI Việt Nam.")}
    </p>
</motion.div>


                {/* WHY CHOOSE US */}
                <motion.section variants={fadeUp} className="mb-28 text-center">
                    <h2 className="text-3xl font-semibold mb-8">{tr("Tại sao chọn OpenDataMarket?")}</h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 mt-10">

                        {[
                            tr("Minh bạch & an toàn dữ liệu"),
                            tr("Tích hợp AI hỗ trợ thông minh"),
                            tr("Cộng đồng phát triển chất lượng"),
                            tr("Quy trình giao dịch đơn giản – nhanh chóng")
                        ].map((text, i) => (
                            <motion.div
                                key={i}
                                whileHover={{ scale: 1.07 }}
                                className="bg-slate-900/40 p-6 rounded-2xl border border-purple-400/20 shadow-[0_0_25px_rgba(120,60,255,0.1)]"
                            >
                                <p className="text-gray-200 font-medium">{text}</p>
                            </motion.div>
                        ))}

                    </div>
                </motion.section>

             {/* MISSION */}
<motion.section variants={fadeUp} className="mb-24">
    <h2 className="text-3xl font-semibold mb-6">{tr("Sứ mệnh của chúng tôi")}</h2>

    <p className="
        text-gray-300 
        leading-relaxed 
        text-lg 
        max-w-5xl 
        mx-auto 
        text-justify
    ">
        {tr("OpenDataMarket được xây dựng với mục tiêu tạo ra một hệ sinh thái dữ liệu mở, nơi mọi cá nhân và doanh nghiệp có thể dễ dàng tiếp cận, chia sẻ và khai thác dữ liệu một cách minh bạch, an toàn và hiệu quả. Chúng tôi tin rằng dữ liệu là nền tảng quan trọng thúc đẩy đổi mới sáng tạo trong lĩnh vực trí tuệ nhân tạo và các ngành công nghệ tương lai.")}
        <br /><br />
        {tr("Sứ mệnh của chúng tôi là kết nối cộng đồng phát triển, nhà nghiên cứu và doanh nghiệp thông qua các bộ dữ liệu chất lượng cao, chuẩn hóa và dễ sử dụng, góp phần thúc đẩy sự phát triển bền vững của AI tại Việt Nam.")}
    </p>
</motion.section>


            </motion.div>

        </div>
    );
}
