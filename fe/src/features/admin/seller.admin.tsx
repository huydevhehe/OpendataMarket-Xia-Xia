"use client";

import { dateLocale, tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { fetchFile } from "@/lib/downloadDataset";
import { apiError } from "@/lib/apiError";
import { assetUrl } from "@/lib/apiBase";
import LoadError from "@/components/LoadError";
import { getToken } from "@/lib/session";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useUserProfile } from "@/hooks/user/useUser";
import { useAdminSellerVerification } from "@/hooks/seller/useAdminSellerVerification";
import type { SellerStatus } from "@/services/sellerVerificationApi";

export default function SellerAdmin() {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  // popup từ chối
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);

  useEffect(() => {
    setIsClient(true);
    if (typeof window !== "undefined") {
      setToken(getToken());
    }
  }, []);

  const { data: profile, isLoading: profileLoading } = useUserProfile(
    token || "",
    isClient
  );

  // chỉ admin mới vào được
  useEffect(() => {
    if (!isClient || profileLoading) return;

    if (!token) {
      toast.error(tr("Bạn cần đăng nhập."));
      return router.push("/login");
    }

    if (profile && profile.role !== "admin") {
      toast.error(tr("Chỉ admin mới vào được trang này."));
      return router.push("/");
    }
  }, [isClient, token, profile, profileLoading, router]);

  const {
    items,
    loading: listLoading,
    error: listError,
    refetch,
    approve,
    reject,
  } = useAdminSellerVerification(
    token,
    !!token && !!profile && profile.role === "admin"
  );

  // Ảnh giấy tờ chỉ admin xem được, nên phải tải kèm mã đăng nhập thay vì mở thẳng địa chỉ ảnh
  const openIdImage = async (url: string) => {
    const tab = window.open("", "_blank"); // mở ngay lúc bấm, chờ tải xong mới mở thì trình duyệt chặn
    try {
      const blob = await (await fetchFile(assetUrl(url))).blob();
      const objectUrl = URL.createObjectURL(blob);
      if (tab) tab.location.href = objectUrl;
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (err) {
      tab?.close();
      toast.error(apiError(err, tr("Không mở được ảnh.")));
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await approve(id);
      toast.success(tr("Đã duyệt seller."));
    } catch (err: any) {
      console.error(err);
      toast.error(apiError(err, tr("Lỗi khi duyệt yêu cầu.")));
    }
  };

  const openRejectModal = (id: string) => {
    setRejectId(id);
    setRejectReason("");
    setShowRejectModal(true);
  };

  const handleConfirmReject = async () => {
    if (!rejectId) return;
    if (!rejectReason.trim()) {
      toast.error(tr("Vui lòng nhập lý do từ chối."));
      return;
    }

    try {
      await reject(rejectId, rejectReason.trim());
      toast.success(tr("Đã từ chối yêu cầu seller."));
      setShowRejectModal(false);
      setRejectReason("");
      setRejectId(null);
    } catch (err: any) {
      console.error(err);
      toast.error(apiError(err, tr("Lỗi khi từ chối yêu cầu.")));
    }
  };

  if (!isClient || profileLoading || listLoading) {
    return (
      <div className="text-white/80 text-sm">
        {tr("Đang tải danh sách yêu cầu Seller...")}
      </div>
    );
  }

  if (!profile || profile.role !== "admin") {
    return (
      <div className="text-red-300 text-sm">
        {tr("Bạn không có quyền xem danh sách này.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-purple-300 via-pink-300 to-rose-300 bg-clip-text text-transparent">
            {tr("Quản lý yêu cầu Seller")}
          </h2>
          <p className="mt-1 text-xs md:text-sm text-gray-300">
            {tr("Xem, duyệt hoặc từ chối các yêu cầu đăng ký tài khoản người bán.")}
          </p>
        </div>
        <span className="text-xs md:text-sm px-3 py-1 rounded-full bg-black/40 border border-purple-500/60 text-purple-200">
          {tr("Tổng:")} <span className="font-semibold">{items.length}</span> {tr("yêu cầu")}
        </span>
      </div>

      {listError ? (
        <LoadError error={{ error: listError }} onRetry={refetch} />
      ) : items.length === 0 ? (
        <div className="text-gray-300 text-sm">
          {tr("Chưa có yêu cầu Seller nào.")}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            // 🧠 Meta hiển thị cho điểm AI
            const aiMeta = getAiScoreMeta(item.ai_score as number | null | undefined);
            return (
              <div
                key={item.id}
                className="relative overflow-hidden rounded-2xl border border-purple-700/50 bg-gradient-to-br from-black/60 via-[#090921]/70 to-black/60 backdrop-blur-xl p-4 shadow-[0_0_18px_rgba(168,85,247,0.45)] hover:shadow-[0_0_32px_rgba(168,85,247,0.8)] transition duration-300"
              >
                {/* Card top */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-lg text-white">
                        {item.full_name}
                      </h3>
                      <span className="text-xs text-gray-400">
                        ({item.user?.email || "No email"})
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {tr("Gửi lúc:")}{" "}
                      {new Date(item.created_at).toLocaleString(dateLocale())}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status} />

                    <span
                      className={`px-2 py-1 rounded-full text-[10px] font-semibold border ${aiMeta.badgeClass}`}
                    >
                      AI: {aiMeta.scoreText} – {aiMeta.levelLabel}
                    </span>


                    {item.status === "PENDING" && (
                      <>
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => handleApprove(item.id)}
                        >
                          {tr("Duyệt")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-500 text-red-400 hover:bg-red-900/40"
                          onClick={() => openRejectModal(item.id)}
                        >
                          {tr("Từ chối")}
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* Info grid */}
                <div className="grid md:grid-cols-3 gap-3 text-sm text-gray-200 mb-3">
                  <div className="space-y-0.5">
                    <p>📞 {item.phone_number || tr("Không có")}</p>
                    <p>{tr("身分證/居留證:")} {item.id_number}</p>
                  </div>
                  <div className="space-y-0.5">
                    <p>🏦 {item.bank_name}</p>
                    <p>
                      {tr("Chủ TK:")} {item.bank_user_name} – {item.bank_account}
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p>{tr("Mô tả shop:")} {item.shop_description || "–"}</p>
                  </div>
                </div>

                {/* Ảnh giấy tờ: hồ sơ bị từ chối thì ảnh đã được xoá khỏi máy chủ */}
                {item.status === "REJECTED" ? (
                  <p className="text-xs text-gray-400 mb-2">{tr("Ảnh giấy tờ đã được xoá sau khi từ chối.")}</p>
                ) : (
                <div className="flex flex-wrap gap-3 text-xs mb-2">
                  <button
                    type="button"
                    onClick={() => openIdImage(item.front_image_url)}
                    className="inline-flex items-center gap-1 rounded-full border border-purple-400/70 px-3 py-1 text-purple-200 hover:bg-purple-500/20 hover:text-purple-50 transition"
                  >
                    {tr("Xem ảnh mặt trước")}
                  </button>
                  <button
                    type="button"
                    onClick={() => openIdImage(item.back_image_url)}
                    className="inline-flex items-center gap-1 rounded-full border border-purple-400/70 px-3 py-1 text-purple-200 hover:bg-purple-500/20 hover:text-purple-50 transition"
                  >
                    {tr("Xem ảnh mặt sau")}
                  </button>
                </div>
                )}

                {/* 🧠 Khung ghi chú AI cho admin */}
                <div className="mt-3 rounded-2xl border border-indigo-500/60 bg-indigo-950/40 px-3 py-3 text-xs text-indigo-100 space-y-1">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-[11px] tracking-wide text-indigo-200 uppercase">
                      {tr("Đánh giá từ AI")}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${aiMeta.badgeClass}`}
                    >
                      {tr("Điểm AI:")} {aiMeta.scoreText} – {aiMeta.levelLabel}
                    </span>
                  </div>
                  <p className="leading-relaxed whitespace-pre-line">
                    {item.ai_analysis ||
                      tr("Chưa có đánh giá của AI cho hồ sơ này, vui lòng xem ảnh và tự kiểm tra.")}
                  </p>
                  <p className="mt-1 text-[10px] text-indigo-300/80 italic">
                    {tr("Gợi ý: dùng block này để tham khảo, quyết định cuối cùng vẫn do Admin.")}
                  </p>
                </div>


                {/* Lý do từ chối */}
                {item.status === "REJECTED" && item.admin_note && (
                  <div className="mt-2 text-xs text-red-200 bg-red-500/10 border border-red-500/50 rounded-xl px-3 py-2 flex items-start gap-2">
                    <span className="mt-[2px]">⚠️</span>
                    <p>
                      <span className="font-semibold">{tr("Lý do từ chối: ")}</span>
                      {item.admin_note}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal từ chối */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-purple-600 bg-[#070920]/95 p-6 shadow-[0_0_30px_rgba(168,85,247,0.7)]">
            <h3 className="text-lg font-semibold mb-3 text-purple-200">
              {tr("Nhập lý do từ chối")}
            </h3>
            <p className="text-xs text-gray-300 mb-3">
              {tr("Lý do này sẽ hiển thị cho người dùng ở trang Hồ sơ sau khi yêu cầu bị từ chối.")}
            </p>

            <textarea
              className="w-full min-h-[120px] rounded-xl border border-purple-500/60 bg-black/40 p-3 text-sm text-white outline-none focus:ring-2 focus:ring-purple-500"
              placeholder={tr("Ví dụ: Ảnh CCCD không rõ, vui lòng chụp lại và gửi yêu cầu mới...")}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />

            <div className="mt-4 flex justify-end gap-3">
              <Button
                variant="outline"
                className="border-gray-500 text-gray-200 hover:bg-gray-800/60"
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectReason("");
                  setRejectId(null);
                }}
              >
                {tr("Hủy")}
              </Button>
              <Button
                className="bg-red-600 hover:bg-red-700"
                onClick={handleConfirmReject}
              >
                {tr("Xác nhận từ chối")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: SellerStatus }) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  let label = "";
  let className = "";

  switch (status) {
    case "PENDING":
      label = tr("Đang chờ duyệt");
      className =
        "bg-yellow-500/20 text-yellow-300 border border-yellow-500/60";
      break;
    case "APPROVED":
      label = tr("Đã duyệt");
      className =
        "bg-green-500/20 text-green-300 border border-green-500/60";
      break;
    case "REJECTED":
      label = tr("Đã từ chối");
      className = "bg-red-500/20 text-red-300 border border-red-500/60";
      break;
  }

  return (
    <span
      className={`px-2 py-1 rounded-full text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

/**
 * Tính meta hiển thị cho điểm AI (màu + label)
 */
function getAiScoreMeta(score?: number | null) {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return {
      scoreText: "N/A",
      levelLabel: tr("Chưa có đánh giá"),
      badgeClass: "border-slate-400/60 text-slate-200 bg-slate-600/20",
    };
  }

  const rounded = Math.round(score);
  let levelLabel = "";
  let badgeClass = "";

  if (rounded >= 80) {
    levelLabel = tr("Tin cậy cao");
    badgeClass = "border-emerald-400/70 text-emerald-200 bg-emerald-900/30";
  } else if (rounded >= 50) {
    levelLabel = tr("Mức trung bình");
    badgeClass = "border-yellow-400/70 text-yellow-200 bg-yellow-900/30";
  } else {
    levelLabel = tr("Rủi ro cao");
    badgeClass = "border-red-400/70 text-red-200 bg-red-900/30";
  }

  return {
    scoreText: `${rounded}/100`,
    levelLabel,
    badgeClass,
  };
}
