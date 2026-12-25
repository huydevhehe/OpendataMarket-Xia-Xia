import { useCallback, useRef } from "react";

/**
 * Chặn bấm đúp. `disabled` chỉ có tác dụng sau lần vẽ lại, còn ref khoá ngay lập tức.
 * Hàm trả về true nghĩa là đã xong và sắp rời trang: giữ khoá luôn.
 */
export function useSubmitLock() {
  const busy = useRef(false);
  return useCallback(async (submit: () => Promise<unknown>) => {
    if (busy.current) return;
    busy.current = true;
    let done: unknown;
    try {
      done = await submit();
    } finally {
      if (done !== true) busy.current = false;
    }
  }, []);
}
