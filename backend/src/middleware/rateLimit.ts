import rateLimit from 'express-rate-limit';

const limiter = (windowMs: number, limit: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Demasiadas solicitudes, intenta más tarde' } },
  });

export const loginLimiter = limiter(15 * 60_000, 20);
export const refreshLimiter = limiter(15 * 60_000, 120);
export const webhookLimiter = limiter(60_000, 30);
export const copilotLimiter = limiter(60_000, 15);
