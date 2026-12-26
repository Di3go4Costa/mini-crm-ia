import { CampaignSource, Stage } from '@prisma/client';
import { z } from 'zod';
import { emailSchema, text } from '../../lib/sanitize';
import { TONES } from '../../services/aiCopyService';
import { INTERACTION_TYPES } from '../../services/scoringEngine';

export const idParam = z.object({ id: z.string().uuid() });

export const createLeadSchema = z.object({
  fullName: text(2, 120),
  email: emailSchema,
  phone: text(0, 30).nullish(),
  company: text(0, 120).nullish(),
  campaignSource: z.nativeEnum(CampaignSource),
  budgetEstimated: z.coerce.number().min(0).max(1_000_000_000).default(0),
  notes: text(0, 2000).nullish(),
  assignedToId: z.string().uuid().nullish(),
});
export type CreateLeadDto = z.infer<typeof createLeadSchema>;

export const updateLeadSchema = createLeadSchema
  .partial()
  .extend({ budgetEstimated: z.coerce.number().min(0).max(1_000_000_000).optional() });

export const listQuerySchema = z.object({
  source: z.nativeEnum(CampaignSource).optional(),
  stage: z.nativeEnum(Stage).optional(),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
  search: z.string().trim().max(100).optional(),
});

export const stageSchema = z.object({
  stage: z.nativeEnum(Stage),
  expectedStage: z.nativeEnum(Stage).optional(),
});
export const eventSchema = z.object({
  type: z.enum(INTERACTION_TYPES),
  description: text(0, 500).optional(),
});
export const draftSchema = z.object({ tone: z.enum(TONES) });
export const sendSchema = z.object({ subject: text(1, 200), body: text(1, 5000) });
