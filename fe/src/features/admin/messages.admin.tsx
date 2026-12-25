"use client";

import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import LoadError from "@/components/LoadError";
import { Button } from "@/components/ui/button";
import { apiError } from "@/lib/apiError";
import api from "@/lib/axios";
import { getToken } from "@/lib/session";

interface ContactMessage {
  id: string;
  kind: "contact" | "newsletter";
  name: string | null;
  email: string;
  message: string | null;
  handled: boolean;
  created_at: string;
}

const auth = () => ({ headers: { Authorization: `Bearer ${getToken()}` } });

/** Tin gửi từ trang Liên hệ và email đăng ký nhận tin ở cuối trang */
export default function AdminMessages() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const [kind, setKind] = useState<ContactMessage["kind"]>("contact");
  const queryClient = useQueryClient();
  const { data = [], isLoading, error, refetch } = useQuery({
    queryKey: ["contact-messages"],
    queryFn: async () => (await api.get<ContactMessage[]>("/contact", auth())).data,
    refetchOnMount: "always",
  });
  const toggle = useMutation({
    mutationFn: async (m: ContactMessage) => api.patch(`/contact/${m.id}`, { handled: !m.handled }, auth()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["contact-messages"] }),
    onError: (err) => toast.error(apiError(err, tr("Thao tác không thành công."))),
  });

  const list = data.filter((m) => m.kind === kind);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{tr("Tin nhắn liên hệ")}</h1>
      <div className="flex flex-wrap gap-2">
        {([["contact", tr("Tin nhắn")], ["newsletter", tr("Đăng ký nhận tin")]] as const).map(([key, label]) => (
          <Button key={key} className={kind === key ? "bg-purple-600 text-white hover:bg-purple-500" : "bg-gray-800 text-gray-300 hover:bg-gray-700"} onClick={() => setKind(key)}>
            {label} ({data.filter((m) => m.kind === key).length})
          </Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-gray-400">{tr("Đang tải...")}</p>
      ) : error ? (
        <LoadError error={error} onRetry={refetch} />
      ) : !list.length ? (
        <p className="rounded-xl border border-gray-800 bg-gray-900/70 p-6 text-center text-gray-400">{tr("Chưa có tin nào.")}</p>
      ) : (
        <ul className="space-y-3">
          {list.map((m) => (
            <li key={m.id} className="rounded-xl border border-gray-800 bg-gray-900/70 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  {m.name && <p className="font-semibold text-white break-words">{m.name}</p>}
                  <a href={`mailto:${m.email}`} className="text-sm text-sky-300 hover:underline break-all">{m.email}</a>
                  <p className="text-xs text-gray-500">{new Date(m.created_at).toLocaleString(dateLocale())}</p>
                </div>
                {m.kind === "contact" && (
                  <Button size="sm" variant={m.handled ? "outline" : "default"} disabled={toggle.isPending} onClick={() => toggle.mutate(m)}>
                    {m.handled ? tr("Mở lại") : tr("Đánh dấu đã xử lý")}
                  </Button>
                )}
              </div>
              {m.message && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-200">{m.message}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
