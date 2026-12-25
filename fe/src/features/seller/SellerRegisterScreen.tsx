"use client";

import { useSubmitLock } from "@/hooks/useSubmitLock";
import { apiError } from "@/lib/apiError";
import { getToken } from "@/lib/session";
import { API_BASE } from "@/lib/apiBase";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useUserProfile } from "@/hooks/user/useUser";
import { useLanguage } from "@/context/LanguageContext";

type SellerFormState = {
  full_name: string;
  phone: string;
  id_number: string;
  bank_name: string;
  bank_owner: string;
  bank_account: string;
  shop_description: string;
  front_image: File | null;
  back_image: File | null;
};

export default function SellerRegisterScreen() {
  const router = useRouter();
  const { t, locale: language } = useLanguage();

  // giống profile: lấy token từ localStorage
  const [isClient, setIsClient] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    setIsClient(true);
    if (typeof window !== "undefined") {
      setToken(getToken());
    }
  }, []);

  // gọi hook lấy profile, giống ProfilePage
  const { data: profile, isLoading } = useUserProfile(token || "", isClient);

  const [form, setForm] = useState<SellerFormState>({
    full_name: "",
    phone: "",
    id_number: "",
    bank_name: "",
    bank_owner: "",
    bank_account: "",
    shop_description: "",
    front_image: null,
    back_image: null,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useSubmitLock();
  const prefilled = useRef(false);

  // nếu không có token → đá về login
  useEffect(() => {
    if (!isClient) return;
    if (!token) {
      toast.error(language === "zh-TW" ? "請先登入後再申請成為賣家。" : "Bạn cần đăng nhập trước khi đăng ký Seller.");
      router.push("/login");
    }
  }, [isClient, token, router, language]);

  // Prefill dữ liệu từ profile khi đã load xong
  useEffect(() => {
    // Chỉ điền sẵn một lần: hồ sơ tải lại (đổi cửa sổ rồi quay lại) không được đè lên chữ đang gõ
    if (!profile || prefilled.current) return;
    prefilled.current = true;

    setForm((prev) => ({
      ...prev,
      full_name: profile.full_name ?? prev.full_name,
      phone: profile.phone_number ?? prev.phone,
      bank_name: profile.bank_name ?? prev.bank_name,
      bank_owner: profile.bank_user_name ?? prev.bank_owner,
      bank_account: profile.bank_account ?? prev.bank_account,
    }));
  }, [profile]);

  const handleChange =
    (field: keyof SellerFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

  const handleFileChange =
    (field: "front_image" | "back_image") =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0] ?? null;
      setForm((prev) => ({ ...prev, [field]: file }));
    };

  const handleSubmit = async () => {
    if (!profile) {
      return toast.error(language === "zh-TW" ? "找不到用戶資訊。" : "Không tìm thấy thông tin người dùng.");
    }

    if (!token) {
      toast.error(language === "zh-TW" ? "請先登入後再申請成為賣家。" : "Bạn cần đăng nhập trước khi đăng ký Seller.");
      return router.push("/login");
    }

    const trimmedId = form.id_number.trim().toUpperCase();
    if (!form.full_name || !trimmedId || !form.front_image || !form.back_image) {
      return toast.error(
        language === "zh-TW"
          ? "請完整填寫姓名、身分證字號/居留證號並上傳正反面證件照片。"
          : "Vui lòng nhập đầy đủ họ tên, số Thẻ căn cước/Cư trú và tải lên cả 2 ảnh mặt trước / mặt sau."
      );
    }

    // Kiểm tra định dạng Thẻ căn cước Đài Loan (身分證) hoặc Thẻ cư trú (居留證 ARC): 1 chữ in hoa + 9 số
    const taiwanIdPattern = /^[A-Z][0-9]{9}$/;
    if (!taiwanIdPattern.test(trimmedId)) {
      return toast.error(
        language === "zh-TW"
          ? "身分證字號或居留證號格式錯誤 (需為1碼大寫英文字母 + 9碼數字，例如：A123456789)。"
          : "Định dạng Thẻ căn cước/Cư trú không hợp lệ (cần 1 chữ cái in hoa + 9 chữ số, VD: A123456789)."
      );
    }

    // Kiểm tra số điện thoại Đài Loan nếu có nhập (09xxxxxxxx)
    if (form.phone && form.phone.trim()) {
      const taiwanPhonePattern = /^09\d{8}$/;
      if (!taiwanPhonePattern.test(form.phone.trim().replace(/\D/g, ""))) {
        return toast.error(
          language === "zh-TW"
            ? "聯絡手機號碼格式不符 (需為台灣門號 09 開頭之10碼數字，例如：0912345678)。"
            : "Số điện thoại không hợp lệ (phải là số di động Đài Loan 10 số bắt đầu bằng 09, VD: 0912345678)."
        );
      }
    }

    if (!form.bank_name.trim() || !form.bank_owner.trim() || !form.bank_account.trim()) {
      return toast.error(
        language === "zh-TW"
          ? "請完整填寫撥款銀行、戶名與帳號。"
          : "Vui lòng nhập đầy đủ ngân hàng, tên chủ tài khoản và số tài khoản nhận tiền."
      );
    }

    try {
      setIsSubmitting(true);

      // 1️⃣ Upload ảnh lên backend để lấy URL
      const fileForm = new FormData();
      fileForm.append("front_image", form.front_image);
      fileForm.append("back_image", form.back_image);

      const uploadRes = await fetch(`${API_BASE}/seller-upload/images`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fileForm,
      });

      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.message || (language === "zh-TW" ? "證件照片上傳失敗。" : "Không thể tải lên ảnh giấy tờ."));
      }

      const frontImageUrl = uploadData.front_image_url;
      const backImageUrl = uploadData.back_image_url;

      // 2️⃣ Gửi request Seller kèm URL ảnh thật
      const res = await fetch(`${API_BASE}/seller/verification`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: form.full_name,
          phone_number: form.phone,
          id_number: trimmedId,
          bank_name: form.bank_name.trim(),
          bank_user_name: form.bank_owner.trim(),
          bank_account: form.bank_account.trim(),
          shop_description: form.shop_description,
          front_image_url: frontImageUrl,
          back_image_url: backImageUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || (language === "zh-TW" ? "無法送出賣家申請。" : "Không thể gửi yêu cầu Seller."));
      }

      toast.success(
        language === "zh-TW"
          ? "賣家申請已送出！AI 智慧初審與管理員正在審核中。"
          : "Đã gửi yêu cầu Seller, đang chờ AI và admin xét duyệt."
      );
      router.push("/profile");
      return true;
    } catch (err: any) {
      console.error(err);
      toast.error(apiError(err, (language === "zh-TW" ? "送出賣家申請時發生錯誤。" : "Lỗi khi gửi yêu cầu Seller.")));
    } finally {
      setIsSubmitting(false);
    }
  };

  // loading giống profile
  if (!isClient || isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#302b63] to-[#24243e] px-4">
        <div className="max-w-2xl w-full bg-black/40 border border-purple-700 p-8 rounded-2xl shadow-2xl backdrop-blur-md text-white space-y-4 animate-pulse">
          <div className="flex flex-col items-center mb-6">
            <div className="w-24 h-24 rounded-full bg-purple-700/30 mb-4"></div>
            <div className="h-6 w-32 bg-purple-700/30 mb-2 rounded"></div>
            <div className="h-4 w-24 bg-purple-700/20 rounded"></div>
          </div>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-10 w-full bg-purple-700/10 rounded-md" />
          ))}
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#302b63] to-[#24243e] flex items-center justify-center text-white">
        {language === "zh-TW" ? "找不到用戶資訊。" : "Không tìm thấy thông tin người dùng."}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#302b63] to-[#24243e] py-10 px-4">
      <div className="max-w-3xl mx-auto bg-black/40 border border-purple-500/40 rounded-3xl shadow-2xl backdrop-blur-md text-white p-8 md:p-10">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">
            {language === "zh-TW" ? "申請成為" : "Đăng ký"}{" "}
            <span className="bg-gradient-to-r from-purple-400 via-pink-400 to-blue-400 text-transparent bg-clip-text">
              {language === "zh-TW" ? "認證賣家 (Seller)" : "Seller account"}
            </span>
          </h1>
          <p className="text-sm md:text-base text-gray-300">
            {t("seller.registerDesc")}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={(e) => { e.preventDefault(); lock(handleSubmit); }} className="space-y-8">
          {/* Nhóm 1: thông tin cá nhân */}
          <div>
            <h2 className="text-lg font-semibold mb-3">
              {language === "zh-TW" ? "基本身分資訊" : "Thông tin cá nhân"}
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-1">{t("seller.fullName")}</label>
                <Input
                  placeholder={language === "zh-TW" ? "例如：陳大明" : "VD: Nguyễn Văn A"}
                  value={form.full_name}
                  onChange={handleChange("full_name")}
                />
              </div>
              <div>
                <label className="block text-sm mb-1">{t("seller.phone")}</label>
                <Input
                  placeholder={t("seller.phonePlaceholder")}
                  value={form.phone}
                  onChange={handleChange("phone")}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm mb-1">{t("seller.idType")}</label>
                <Input
                  placeholder={t("seller.idPlaceholder")}
                  value={form.id_number}
                  onChange={handleChange("id_number")}
                />
              </div>
            </div>
          </div>

          {/* Nhóm 2: thanh toán – lấy từ profile & disable */}
          <div>
            <h2 className="text-lg font-semibold mb-3">
              {language === "zh-TW" ? "撥款銀行帳戶資訊" : "Thông tin thanh toán"}
            </h2>
            <p className="text-xs text-gray-400 mb-2">
              {language === "zh-TW"
                ? "已自動帶入個人檔案中的帳戶資料，可直接修改。審核通過後，賣出款項將匯入此帳戶。"
                : "Đã điền sẵn theo hồ sơ của bạn, sửa trực tiếp ở đây được. Tiền bán hàng sẽ chuyển vào tài khoản này."}
            </p>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-1">{t("seller.bankSelect")}</label>
                <Input
                  placeholder="004 臺灣銀行"
                  value={form.bank_name}
                  onChange={handleChange("bank_name")}
                />
              </div>
              <div>
                <label className="block text-sm mb-1">{t("seller.bankUserName")}</label>
                <Input
                  placeholder={t("seller.fullName")}
                  value={form.bank_owner}
                  onChange={handleChange("bank_owner")}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm mb-1">{t("seller.bankAccount")}</label>
                <Input
                  placeholder="004-xxxx-xxxxxx"
                  value={form.bank_account}
                  onChange={handleChange("bank_account")}
                />
              </div>
            </div>
          </div>

          {/* Nhóm 3: mô tả gian hàng */}
          <div>
            <h2 className="text-lg font-semibold mb-3">
              {language === "zh-TW" ? "賣家專營領域與簡介" : "Mô tả gian hàng"}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm mb-1">{t("seller.shopDesc")}</label>
                <Textarea
                  placeholder={language === "zh-TW" ? "簡述您預計刊登銷售的資料領域 (例如：金融行情、自然語言、台灣氣象等)..." : "Mô tả ngắn về loại dataset bạn sẽ bán..."}
                  value={form.shop_description}
                  onChange={handleChange("shop_description")}
                  className="min-h-[80px]"
                />
              </div>
            </div>
          </div>

          {/* Nhóm 4: Giấy tờ tùy thân Đài Loan */}
          <div>
            <h2 className="text-lg font-semibold mb-3">
              {language === "zh-TW" ? "上傳身分證 / 居留證照片" : "Xác minh Giấy tờ tùy thân"}
            </h2>
            <p className="text-sm text-gray-300 mb-3">
              {t("seller.uploadNotice")}
            </p>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-1">{t("seller.idFrontImage")}</label>
                <Input type="file" accept="image/*" onChange={handleFileChange("front_image")} />
              </div>
              <div>
                <label className="block text-sm mb-1">{t("seller.idBackImage")}</label>
                <Input type="file" accept="image/*" onChange={handleFileChange("back_image")} />
              </div>
            </div>
          </div>

          {/* Check + submit */}
          <div className="flex items-start gap-2 text-sm">
            <input type="checkbox" required className="mt-1" />
            <span>
              {language === "zh-TW"
                ? "本人保證上述填寫之所有個人及銀行資料皆屬實無訛，並同意平台使用 AI 智慧審核輔助系統驗證賣家身分。"
                : "Tôi cam kết các thông tin cung cấp là chính xác và đồng ý cho hệ thống sử dụng AI để hỗ trợ xét duyệt tài khoản Seller của tôi."}
            </span>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting
                ? (language === "zh-TW" ? "資料送出中..." : "Đang gửi...")
                : t("seller.submitVerification")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
