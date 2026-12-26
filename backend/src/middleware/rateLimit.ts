import { NextFunction, Request, Response } from "express";

export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  checkAndConsume(key: string): { allowed: boolean; remaining: number; retryAfterMs: number } {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const existing = (this.hits.get(key) || []).filter((ts) => ts > cutoff);

    if (existing.length >= this.maxRequests) {
      const oldest = existing[0];
      const retryAfterMs = Math.max(100, oldest + this.windowMs - now);
      this.hits.set(key, existing);
      return { allowed: false, remaining: 0, retryAfterMs };
    }

    existing.push(now);
    this.hits.set(key, existing);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - existing.length),
      retryAfterMs: 0,
    };
  }

  reset(key?: string): void {
    if (key) {
      this.hits.delete(key);
    } else {
      this.hits.clear();
    }
  }
}

export const chatRateLimiter = new SlidingWindowRateLimiter(5, 10_000);

export function enforceChatRateLimit(req: Request, res: Response, next: NextFunction): void {
  const userId = req.user?.id;
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const result = chatRateLimiter.checkAndConsume(userId);
  if (!result.allowed) {
    const retryAfterSec = Math.ceil(result.retryAfterMs / 1000);
    res.setHeader("Retry-After", String(retryAfterSec));
    res.status(429).json({
      error: `Rate limit exceeded. Maximum 5 messages per 10 seconds. Please wait ${retryAfterSec}s.`,
      code: "RATE_LIMIT_EXCEEDED",
      retryAfterMs: result.retryAfterMs,
    });
    return;
  }

  next();
}
