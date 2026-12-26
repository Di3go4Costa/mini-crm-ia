import { Prisma, type LeadEventType } from '@prisma/client';
import { HttpError } from '../lib/errors';
import { calculateScore, INTERACTION_TYPES } from './scoringEngine';

/** Bloquea la fila del lead para serializar recálculos concurrentes. */
export async function lockLead(tx: Prisma.TransactionClient, leadId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM leads WHERE id = ${leadId} FOR UPDATE`;
}

export async function computeScore(tx: Prisma.TransactionClient, leadId: string): Promise<number> {
  const lead = await tx.lead.findUnique({
    where: { id: leadId },
    include: { events: { select: { type: true } } },
  });
  if (!lead) throw new HttpError(404, 'NOT_FOUND', 'Lead no encontrado');
  return calculateScore({
    campaignSource: lead.campaignSource,
    budgetEstimated: lead.budgetEstimated.toNumber(),
    phone: lead.phone,
    company: lead.company,
    eventTypes: lead.events.map((e) => e.type),
    lastInteractionAt: lead.lastInteractionAt,
    createdAt: lead.createdAt,
  });
}

/** Registra un evento, recalcula el score y guarda el historial, todo en la misma transacción. */
export async function recordEvent(
  tx: Prisma.TransactionClient,
  leadId: string,
  type: LeadEventType,
  description: string,
): Promise<void> {
  await lockLead(tx, leadId);
  const before = await tx.lead.findUniqueOrThrow({ where: { id: leadId }, select: { leadScore: true } });
  const event = await tx.leadEvent.create({
    data: { leadId, type, description, scoreAfter: before.leadScore },
  });
  if ((INTERACTION_TYPES as readonly string[]).includes(type) || type === 'EMAIL_SENT') {
    await tx.lead.update({ where: { id: leadId }, data: { lastInteractionAt: new Date() } });
  }
  const score = await computeScore(tx, leadId);
  await tx.lead.update({ where: { id: leadId }, data: { leadScore: score } });
  await tx.leadEvent.update({
    where: { id: event.id },
    data: { scoreAfter: score, points: score - before.leadScore },
  });
}
