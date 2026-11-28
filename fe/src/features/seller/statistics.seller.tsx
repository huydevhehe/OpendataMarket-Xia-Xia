"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { BarChart3, TrendingUp, DollarSign, Database } from "lucide-react";

export default function SellerStatsPage() {
    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                    <BarChart3 className="w-6 h-6 text-emerald-400" /> Thống kê hoạt động
                </h2>
                <p className="text-sm text-gray-400">
                    Tổng quan hiệu suất bán hàng và lượng tương tác với các dataset của bạn.
                </p>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Card className="bg-gray-900/70 border-gray-800 p-5">
                    <CardHeader className="p-0 pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm text-gray-400 font-medium">Tổng doanh thu</CardTitle>
                        <DollarSign className="w-5 h-5 text-emerald-400" />
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="text-2xl font-bold text-white">NT$ 0 元</div>
                        <p className="text-xs text-gray-500 mt-1">Cập nhật tự động theo các đơn hàng</p>
                    </CardContent>
                </Card>

                <Card className="bg-gray-900/70 border-gray-800 p-5">
                    <CardHeader className="p-0 pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm text-gray-400 font-medium">Dataset đang hoạt động</CardTitle>
                        <Database className="w-5 h-5 text-blue-400" />
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="text-2xl font-bold text-white">Sẵn sàng</div>
                        <p className="text-xs text-gray-500 mt-1">Quản lý tại tab My Datasets</p>
                    </CardContent>
                </Card>

                <Card className="bg-gray-900/70 border-gray-800 p-5">
                    <CardHeader className="p-0 pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm text-gray-400 font-medium">Tỷ lệ đánh giá tốt</CardTitle>
                        <TrendingUp className="w-5 h-5 text-purple-400" />
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="text-2xl font-bold text-white">100%</div>
                        <p className="text-xs text-gray-500 mt-1">Dựa trên các phản hồi gần nhất</p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
