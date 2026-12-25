import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { useMutation } from '@tanstack/react-query';
import { login, logout, register } from '@/services/authService';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner'; // dùng sonner thay cho toast cũ
import { RegisterInput } from '@/types/index';
import { decodeToken } from '@/lib/decodeToken';
import { apiError } from '@/lib/apiError';
import { useSubmitLock } from '@/hooks/useSubmitLock';

export const useAuth = () => {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const router = useRouter();
    const lockRegister = useSubmitLock();


    const loginMutation = useMutation({
        mutationFn: login,
        onSuccess: (data) => {
            const decodedToken = decodeToken(data.token);
            toast.success(tr("Đăng nhập thành công"));

            // console.log("Decoded Token:", decodedToken);

            if (decodedToken?.role === "buyer") {
                router.push("/");
            } else if (decodedToken?.role === "seller") {
                router.push(`/seller/${decodedToken.user_id}`);
            } else if (decodedToken?.role === "admin") {
                router.push("/admin");
            }
        },
        onError: (error: any) => {
            if (error.response?.status === 401) {
                toast.error(tr("Sai email hoặc mật khẩu. Vui lòng thử lại."));
            } else {
                toast.error(apiError(error, tr("Không đăng nhập được, kiểm tra lại kết nối tới máy chủ.")));
            }
        },
    });

    const registerMutation = useMutation({
        mutationFn: register,
        onSuccess: () => {
            toast.success(tr("Đăng ký thành công"));
            router.push('/login');
        },
        onError: (error) => {
            toast.error(apiError(error, tr("Đăng ký thất bại")));
        },
    });

    const logoutMutation = useMutation({
        mutationFn: logout,
        onSuccess: () => {
            toast.success(tr("Đăng xuất thành công"));
            router.push('/login');
        },
        onError: () => {
            toast.error(tr("Đăng xuất thất bại"));
        },
    });

    return {
        login: loginMutation.mutate,
        loginLoading: loginMutation.status === 'pending',
        // Đăng ký xong thì giữ khoá: trang sắp chuyển, bấm thêm sẽ báo "email đã tồn tại" dù đã thành công
        register: (data: RegisterInput) =>
            lockRegister(() => registerMutation.mutateAsync(data).then(() => true, () => false)),
        registerLoading: registerMutation.isPending || registerMutation.isSuccess,
        logout: logoutMutation.mutate,
        logoutLoading: logoutMutation.isPending,
    };
};
