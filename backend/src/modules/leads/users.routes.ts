import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { asyncHandler } from '../../middleware/asyncHandler';
import { requireAuth, requireRole } from '../../middleware/auth';

export const usersRouter = Router();

usersRouter.get(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    res.json(await prisma.user.findMany({ select: { id: true, fullName: true, role: true } }));
  }),
);
