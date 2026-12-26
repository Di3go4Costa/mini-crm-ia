import type { CampaignSource, LeadEventType } from '@prisma/client';

/**
 * Motor de lead scoring (funciones puras, sin base de datos).
 * score = perfil (fuente + presupuesto + datos) + interacciones - inactividad, acotado a 0..100.
 * El presupuesto se interpreta en USD.
 */
export const INTERACTION_TYPES = [
  'EMAIL_OPEN',
  'FORM_SUBMIT',
  'QUOTE_REQUEST',
  'MEETING_BOOKED',
  'REPLY',
] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];

export const SOURCE_POINTS: Record<CampaignSource, number> = {
  REFERRAL: 20,
  WHATSAPP: 15,
  GOOGLE_ADS: 12,
  ORGANIC: 10,
  META_ADS: 8,
};

/** `max` limita cuántas veces suma un mismo tipo, para que no se infle el puntaje. */
export const INTERACTION_RULES: Record<InteractionType, { points: number; max: number }> = {
  EMAIL_OPEN: { points: 3, max: 3 },
  FORM_SUBMIT: { points: 10, max: 2 },
  REPLY: { points: 12, max: 2 },
  QUOTE_REQUEST: { points: 20, max: 1 },
  MEETING_BOOKED: { points: 25, max: 1 },
};

const BUDGET_TIERS = [
  { min: 10_000, points: 25 },
  { min: 5_000, points: 18 },
  { min: 2_000, points: 12 },
  { min: 500, points: 6 },
];

export interface ScoringInput {
  campaignSource: CampaignSource;
  budgetEstimated: number;
  phone: string | null;
  company: string | null;
  eventTypes: LeadEventType[];
  lastInteractionAt: Date | null;
  createdAt: Date;
}

const isInteraction = (type: LeadEventType): type is InteractionType =>
  (INTERACTION_TYPES as readonly string[]).includes(type);

export function calculateScore(input: ScoringInput, now: Date = new Date()): number {
  const budget = BUDGET_TIERS.find((t) => input.budgetEstimated >= t.min)?.points ?? 0;
  const profile =
    SOURCE_POINTS[input.campaignSource] + budget + (input.phone ? 5 : 0) + (input.company ? 5 : 0);

  const counts = new Map<InteractionType, number>();
  for (const type of input.eventTypes) {
    if (isInteraction(type)) counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  let engagement = 0;
  for (const [type, count] of counts) {
    const rule = INTERACTION_RULES[type];
    engagement += rule.points * Math.min(count, rule.max);
  }

  const idleDays = (now.getTime() - (input.lastInteractionAt ?? input.createdAt).getTime()) / 86_400_000;
  const penalty = idleDays > 30 ? 20 : idleDays > 14 ? 10 : 0;

  return Math.max(0, Math.min(100, profile + engagement - penalty));
}
