import type { Role } from '@prisma/client';
import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { HttpError } from '../lib/errors';

const payloadSchema = z.object({ sub: z.string(), role: z.enum(['ADMIN', 'SALES_AGENT']) });

export const requireAuth: RequestHandler = (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'UNAUTHORIZED', 'Falta el token'));
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    const payload = payloadSchema.parse(decoded);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new HttpError(401, 'UNAUTHORIZED', 'Token inválido o vencido'));
  }
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'FORBIDDEN', 'No tienes permiso para esta acción'));
    }
    next();
  };

export function currentUser(req: Request): { id: string; role: Role } {
  if (!req.user) throw new HttpError(401, 'UNAUTHORIZED', 'No autenticado');
  return req.user;
}
