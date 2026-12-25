"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/axios";
import { decodeToken } from "@/lib/decodeToken";
import { clearSession, getToken } from "@/lib/session";

/**
 * Chặn trang theo vai trò. Vai trò lấy từ máy chủ vì mã đăng nhập chỉ ghi vai trò lúc đăng nhập:
 * người vừa được duyệt bán hàng vẫn mang mã "buyer".
 */
export function useAuthGuard(allowedRoles: string[] = ["admin"]) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const router = useRouter();

    useEffect(() => {
        let cancelled = false;

        const deny = (message: string) => {
            alert(message);
            router.replace("/login");
        };

        const check = async () => {
            const token = getToken();
            const decoded = decodeToken(token);

            if (!decoded || (decoded.exp ?? 0) * 1000 < Date.now()) {
                clearSession();
                return deny(token ? tr("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.") : tr("Bạn cần đăng nhập để truy cập trang này!"));
            }

            let role = decoded.role;
            try {
                const res = await api.get<{ data: { role: string } }>("/user/me", {
                    headers: { Authorization: `Bearer ${token}` },
                });
                role = res.data.data.role;
            } catch (err: any) {
                if (cancelled) return;
                // Bị khoá thì setupApiClient đã lo; mất kết nối thì tạm dùng vai trò trong mã, máy chủ vẫn tự chặn
                if (err?.response?.status === 401) {
                    clearSession();
                    return deny(tr("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại."));
                }
                if (err?.response) return;
            }
            if (!cancelled && !allowedRoles.includes(role)) {
                deny(tr("Truy cập bị từ chối! Bạn không có quyền truy cập trang này."));
            }
        };

        check();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [router]);
}
