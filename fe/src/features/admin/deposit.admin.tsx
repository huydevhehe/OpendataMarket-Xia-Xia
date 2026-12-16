"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Clock3, Wallet2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface DepositRequest {
  wallet_tx_id: string;
  amount: number;
  status: string;
  description: string;
  created_at: string;
  wallet: {
    user: {
      full_name: string;
      email: string;
    };
  };
}

export default function AdminDepositPage() {
  const [requests, setRequests] = useState<DepositRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);

  const fetchRequests = async () => {
    const token = localStorage.getItem("accessToken");
    try {
      setLoading(true);
      const res = await axios.get<DepositRequest[]>(`${API_BASE}/deposit/admin/pending`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setRequests(res.data);
    } catch (error) {
      toast.error("Không thể tải danh sách nạp tiền.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleApprove = async (id: string) => {
    const token = localStorage.getItem("accessToken");
    if (!confirm("Bạn có chắc chắn muốn DUYỆT yêu cầu nạp tiền này?")) return;
    setActionId(id);

    try {
      await axios.post(`${API_BASE}/deposit/admin/approve/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Đã duyệt nạp tiền thành công!");
      fetchRequests();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Duyệt thất bại.");
      fetchRequests();
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (id: string) => {
    const token = localStorage.getItem("accessToken");
    if (!confirm("Bạn có chắc chắn muốn TỪ CHỐI yêu cầu này?")) return;
    setActionId(id);

    try {
      await axios.post(`${API_BASE}/deposit/admin/reject/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Đã từ chối yêu cầu.");
      fetchRequests();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Từ chối thất bại.");
      fetchRequests();
    } finally {
      setActionId(null);
    }
  };

  const filteredRequests = requests.filter(r => 
    (r.wallet?.user?.full_name || "").toLowerCase().includes(search.toLowerCase()) ||
    (r.wallet?.user?.email || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wallet2 className="w-6 h-6 text-emerald-400" />
            Duyệt nạp tiền thủ công
          </h1>
          <p className="text-sm text-gray-400">Quản lý và phê duyệt các giao dịch nạp tiền từ người dùng.</p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <Input 
            placeholder="Tìm theo tên hoặc email..." 
            className="pl-10 bg-slate-900/50 border-slate-700"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-gray-400">Đang tải danh sách...</div>
      ) : filteredRequests.length === 0 ? (
        <Card className="p-10 text-center bg-slate-900/50 border-slate-800 text-gray-400">
          Không có yêu cầu nạp tiền nào đang chờ xử lý.
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredRequests.map((req) => (
            <Card key={req.wallet_tx_id} className="p-5 bg-slate-900/70 border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:border-slate-600 transition-colors">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0">
                  <Wallet2 className="w-6 h-6 text-emerald-400" />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-white text-lg">
                    {req.wallet.user.full_name} 
                    <span className="text-sm font-normal text-gray-400 ml-2">({req.wallet.user.email})</span>
                  </p>
                  <div className="flex items-center gap-4 text-sm">
                    <p className="text-emerald-400 font-mono font-bold">+NT$ {req.amount.toLocaleString("zh-TW")} 元</p>
                    <span className="text-gray-600">|</span>
                    <p className="text-gray-400 flex items-center gap-1">
                      <Clock3 className="w-3 h-3" />
                      {new Date(req.created_at).toLocaleString("vi-VN")}
                    </p>
                  </div>
                  <p className="text-xs text-gray-500 italic">"{req.description}"</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button 
                  variant="outline" 
                  className="border-red-500/50 text-red-400 hover:bg-red-500 hover:text-white"
                  onClick={() => handleReject(req.wallet_tx_id)}
                  disabled={actionId !== null}
                >
                  <XCircle className="w-4 h-4 mr-2" /> Từ chối
                </Button>
                <Button 
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  onClick={() => handleApprove(req.wallet_tx_id)}
                  disabled={actionId !== null}
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" /> Duyệt nạp tiền
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
