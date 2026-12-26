import { CampaignSource } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { env } from '../../config/env';
import { HttpError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { emailSchema, text } from '../../lib/sanitize';
import { asyncHandler } from '../../middleware/asyncHandler';
import { webhookLimiter } from '../../middleware/rateLimit';
import { recordEvent } from '../../services/scoringService';
import { createLead, pickAgent } from '../leads/leads.service';

const digest = (value: string) => createHash('sha256').update(value).digest();

const verifySecret: RequestHandler = (req, _res, next) => {
  const received = req.header('x-webhook-secret') ?? '';
  if (!timingSafeEqual(digest(received), digest(env.WEBHOOK_SECRET))) {
    return next(new HttpError(401, 'BAD_SIGNATURE', 'Secreto de webhook inválido'));
  }
  next();
};

const payloadSchema = z.object({
  full_name: text(2, 120),
  email: emailSchema,
  phone: text(0, 30).optional(),
  company: text(0, 120).optional(),
  campaign_source: z.nativeEnum(CampaignSource),
  budget_estimated: z.coerce.number().min(0).max(1_000_000_000).default(0),
  notes: text(0, 2000).optional(),
});

export const webhooksRouter = Router();

webhooksRouter.post(
  '/leads',
  webhookLimiter,
  verifySecret,
  asyncHandler(async (req, res) => {
    const p = payloadSchema.parse(req.body);
    const existing = await prisma.lead.findUnique({ where: { email: p.email } });
    if (existing) {
      // No sobrescribe datos ya gestionados: solo registra la nueva interacción.
      await prisma.$transaction((tx) => recordEvent(tx, existing.id, 'FORM_SUBMIT', 'Nuevo envío de formulario'));
      res.status(200).json({ id: existing.id, created: false });
      return;
    }
    const lead = await createLead(
      {
        fullName: p.full_name,
        email: p.email,
        phone: p.phone,
        company: p.company,
        campaignSource: p.campaign_source,
        budgetEstimated: p.budget_estimated,
        notes: p.notes,
        assignedToId: await pickAgent(),
      },
      'FORM_SUBMIT',
    );
    res.status(201).json({ id: lead.id, created: true });
  }),
);
