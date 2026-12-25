import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { Button } from "@/components/ui/button";
import { apiError } from "@/lib/apiError";

/** Tải dữ liệu thất bại: nói rõ là lỗi, đừng để người dùng tưởng là không có dữ liệu */
export default function LoadError({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
  return (
    <div role="alert" className="my-6 mx-auto max-w-lg rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-center text-red-200">
      <p>{apiError(error, tr("Không tải được dữ liệu, vui lòng thử lại."))}</p>
      {onRetry && (
        <Button onClick={() => onRetry()} className="mt-4 bg-red-600 hover:bg-red-500 text-white">
          {tr("Thử lại")}
        </Button>
      )}
    </div>
  );
}
