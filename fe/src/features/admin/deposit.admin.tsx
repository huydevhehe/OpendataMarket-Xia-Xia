"use client";

import { ledgerDescription } from "@/lib/ledgerDescription";
import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { apiError } from "@/lib/apiError";
import LoadError from "@/components/LoadError";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Clock3, Wallet2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";


interface DepositRequest {
  wallet_tx_id: string;
  amount: number;
  status: string;
  description: string;
  created_at: string;
  transfer_code: string; // mã người nạp ghi khi chuyển khoản
  wallet: {
    user: {
      full_name: string;
      email: string;
    };
  };
}

export default function AdminDepositPage() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const [requests, setRequests] = useState<DepositRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [search, setSearch] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);

  const fetchRequests = async () => {
    const token = getToken();
    try {
      setLoading(true);
      setLoadError(null);
      const res = await axios.get<DepositRequest[]>(`${API_BASE}/deposit/admin/pending`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setRequests(res.data);
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleApprove = async (id: string) => {
    const token = getToken();
    if (!confirm(tr("Bạn có chắc chắn muốn DUYỆT yêu cầu nạp tiền này?"))) return;
    setActionId(id);

    try {
      await axios.post(`${API_BASE}/deposit/admin/approve/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success(tr("Đã duyệt nạp tiền thành công!"));
      fetchRequests();
    } catch (error: any) {
      toast.error(apiError(error, tr("Duyệt thất bại.")));
      fetchRequests();
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (id: string) => {
    const token = getToken();
    if (!confirm(tr("Bạn có chắc chắn muốn TỪ CHỐI yêu cầu này?"))) return;
    setActionId(id);

    try {
      await axios.post(`${API_BASE}/deposit/admin/reject/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success(tr("Đã từ chối yêu cầu."));
      fetchRequests();
    } catch (error: any) {
      toast.error(apiError(error, tr("Từ chối thất bại.")));
      fetchRequests();
    } finally {
      setActionId(null);
    }
  };

  const filteredRequests = requests.filter(r => 
    (r.wallet?.user?.full_name || "").toLowerCase().includes(search.toLowerCase()) ||
    (r.wallet?.user?.email || "").toLowerCase().includes(search.toLowerCase()) ||
    r.transfer_code.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wallet2 className="w-6 h-6 text-emerald-400" />
            {tr("Duyệt nạp tiền thủ công")}
          </h1>
          <p className="text-sm text-gray-400">{tr("Quản lý và phê duyệt các giao dịch nạp tiền từ người dùng.")}</p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <Input 
            placeholder={tr("Tìm theo tên, email hoặc mã chuyển khoản...")} 
            className="pl-10 bg-slate-900/50 border-slate-700"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-gray-400">{tr("Đang tải danh sách...")}</div>
      ) : loadError ? (
        <LoadError error={loadError} onRetry={fetchRequests} />
      ) : filteredRequests.length === 0 ? (
        <Card className="p-10 text-center bg-slate-900/50 border-slate-800 text-gray-400">
          {tr("Không có yêu cầu nạp tiền nào đang chờ xử lý.")}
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
                      {new Date(req.created_at).toLocaleString(dateLocale())}
                    </p>
                  </div>
                  <p className="text-sm text-gray-300">{tr("Nội dung chuyển khoản:")} <span className="font-mono font-bold text-amber-400">{req.transfer_code}</span></p>
                  <p className="text-xs text-gray-500 italic">"{ledgerDescription(req.description)}"</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button 
                  variant="outline" 
                  className="border-red-500/50 text-red-400 hover:bg-red-500 hover:text-white"
                  onClick={() => handleReject(req.wallet_tx_id)}
                  disabled={actionId !== null}
                >
                  <XCircle className="w-4 h-4 mr-2" /> {tr("Từ chối")}
                </Button>
                <Button 
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  onClick={() => handleApprove(req.wallet_tx_id)}
                  disabled={actionId !== null}
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" /> {tr("Duyệt nạp tiền")}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
