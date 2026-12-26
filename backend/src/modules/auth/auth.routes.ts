import type { User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { Router, type CookieOptions, type Response } from 'express';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { env } from '../../config/env';
import { HttpError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { emailSchema } from '../../lib/sanitize';
import { asyncHandler } from '../../middleware/asyncHandler';
import { currentUser, requireAuth } from '../../middleware/auth';
import { loginLimiter, refreshLimiter } from '../../middleware/rateLimit';

const COOKIE = 'refresh_token';
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: env.NODE_ENV === 'production',
  path: '/api/auth',
};
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(100) });
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const publicUser = (u: User) => ({ id: u.id, email: u.email, fullName: u.fullName, role: u.role });

async function startSession(res: Response, user: User): Promise<void> {
  const refresh = randomBytes(48).toString('hex');
  const maxAge = env.REFRESH_TTL_DAYS * 86_400_000;
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hash(refresh), expiresAt: new Date(Date.now() + maxAge) },
  });
  const accessToken = jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    expiresIn: env.JWT_ACCESS_TTL_MINUTES * 60,
  });
  res.cookie(COOKIE, refresh, { ...cookieOptions, maxAge });
  res.json({ accessToken, user: publicUser(user) });
}

const cookieSchema = z.object({ [COOKIE]: z.string().optional() });
export const authRouter = Router();

authRouter.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new HttpError(401, 'BAD_CREDENTIALS', 'Correo o contraseña incorrectos');
    }
    await startSession(res, user);
  }),
);

authRouter.post(
  '/refresh',
  refreshLimiter,
  asyncHandler(async (req, res) => {
    const token = cookieSchema.parse(req.cookies)[COOKIE];
    if (!token) throw new HttpError(401, 'UNAUTHORIZED', 'No hay sesión');
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: hash(token) },
      include: { user: true },
    });
    if (!stored || stored.expiresAt < new Date()) throw new HttpError(401, 'UNAUTHORIZED', 'Sesión vencida');
    // Rotación: cada refresh token sirve una sola vez.
    const removed = await prisma.refreshToken.deleteMany({ where: { id: stored.id } });
    if (removed.count === 0) throw new HttpError(401, 'UNAUTHORIZED', 'Sesión ya utilizada');
    await startSession(res, stored.user);
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = cookieSchema.parse(req.cookies)[COOKIE];
    if (token) await prisma.refreshToken.deleteMany({ where: { tokenHash: hash(token) } });
    res.clearCookie(COOKIE, cookieOptions);
    res.status(204).end();
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: currentUser(req).id } });
    res.json(publicUser(user));
  }),
);
