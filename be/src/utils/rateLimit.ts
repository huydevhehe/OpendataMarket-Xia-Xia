import { NextFunction, Request, Response } from "express";

/** Giới hạn số lần gọi theo IP cho các API không cần đăng nhập (đếm trong bộ nhớ, đủ cho một máy chủ) */
export const rateLimit = (max: number, windowMs: number) => {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (hits.size > 10_000) for (const [ip, h] of hits) if (h.resetAt <= now) hits.delete(ip);

    const key = req.ip || "unknown";
    const hit = hits.get(key);
    if (!hit || hit.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (++hit.count > max) {
      res.status(429).json({ error: "Bạn gửi quá nhiều lần, vui lòng thử lại sau ít phút" });
      return;
    }
    next();
  };
};
