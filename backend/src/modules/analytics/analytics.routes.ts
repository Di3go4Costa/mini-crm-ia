import { CampaignSource } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { asyncHandler } from '../../middleware/asyncHandler';
import { currentUser, requireAuth } from '../../middleware/auth';
import { scopeFor } from '../leads/leads.service';
import { buildFunnel } from './funnel';

const day = z.string().date();
const querySchema = z
  .object({ from: day.optional(), to: day.optional(), source: z.nativeEnum(CampaignSource).optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { message: 'El rango de fechas es inválido' });

export const analyticsRouter = Router();

analyticsRouter.get(
  '/funnel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { from, to, source } = querySchema.parse(req.query);
    // Fechas en hora de Colombia (UTC-5); "to" incluye el día completo.
    const leads = await prisma.lead.findMany({
      where: {
        ...scopeFor(currentUser(req)),
        campaignSource: source,
        createdAt: {
          gte: from ? new Date(`${from}T00:00:00-05:00`) : undefined,
          lte: to ? new Date(`${to}T23:59:59.999-05:00`) : undefined,
        },
      },
      include: { transitions: { select: { toStage: true, fromStage: true } } },
    });
    res.json(
      buildFunnel(
        leads.map((l) => ({
          stage: l.stage,
          campaignSource: l.campaignSource,
          leadScore: l.leadScore,
          budget: l.budgetEstimated.toNumber(),
          visited: l.transitions.flatMap((t) => [t.fromStage, t.toStage]),
        })),
      ),
    );
  }),
);
