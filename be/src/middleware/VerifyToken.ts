// middleware/verifyToken.ts

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../utils/env";
import prisma from "../utils/prisma";

export interface UserPayload {
  user_id: string;
  role: string;
  wallet_address?: string;
}

export interface AuthRequest extends Request {
  user?: UserPayload;
}

/**
 * Giải mã token và đối chiếu lại với DB: user phải còn tồn tại, chưa bị khoá,
 * và role luôn lấy theo DB (không tin role cũ nằm trong token).
 */
export async function authenticate(token: string): Promise<{ user?: UserPayload; status?: number; error?: string; code?: string }> {
  let decoded: any;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return { status: 401, error: "Token không hợp lệ hoặc hết hạn" };
  }
  if (typeof decoded?.user_id !== "string") return { status: 401, error: "Token không hợp lệ hoặc hết hạn" };

  const dbUser = await prisma.user.findUnique({
    where: { user_id: decoded.user_id },
    select: { user_id: true, role: true, is_active: true, wallet_address: true },
  });
  if (!dbUser) return { status: 401, error: "Tài khoản không còn tồn tại" };
  if (!dbUser.is_active) return { status: 403, error: "Tài khoản đã bị khoá", code: "ACCOUNT_LOCKED" };

  return {
    user: { user_id: dbUser.user_id, role: dbUser.role, wallet_address: dbUser.wallet_address || undefined },
  };
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token && token !== "null" && token !== "undefined") return token;
  }
  return req.cookies?.accessToken || null;
}

export async function verifyToken(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: "Thiếu token" });
    return;
  }

  const result = await authenticate(token);
  if (!result.user) {
    res.status(result.status!).json({ error: result.error, code: result.code });
    return;
  }
  req.user = result.user;
  next();
}

/** Gắn req.user nếu có token hợp lệ, không bắt buộc đăng nhập. */
export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (token) {
    const result = await authenticate(token);
    if (result.user) req.user = result.user;
  }
  next();
}

// 📌 Middleware yêu cầu role
export const requireRole = (roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden: insufficient role" });
      return;
    }

    next();
  };
};
