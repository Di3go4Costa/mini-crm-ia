import { Prisma, type Role, type Stage } from '@prisma/client';
import { HttpError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { emitStageChanged } from '../../services/automation';
import { computeScore, lockLead, recordEvent } from '../../services/scoringService';
import type { CreateLeadDto } from './leads.schemas';

export interface Actor {
  id: string;
  role: Role;
}

/** RBAC a nivel de fila: un agente solo ve y modifica sus leads. */
export const scopeFor = (actor: Actor): Prisma.LeadWhereInput =>
  actor.role === 'ADMIN' ? {} : { assignedToId: actor.id };

export const leadInclude = {
  assignedTo: { select: { id: true, fullName: true } },
} satisfies Prisma.LeadInclude;

type LeadRow = Prisma.LeadGetPayload<{ include: typeof leadInclude }>;

export const toDto = <T extends LeadRow>(lead: T) => ({
  ...lead,
  budgetEstimated: lead.budgetEstimated.toNumber(),
});

export async function assertAccess(actor: Actor, id: string) {
  const lead = await prisma.lead.findFirst({ where: { id, ...scopeFor(actor) }, include: leadInclude });
  // 404 (no 403) para no revelar qué ids existen
  if (!lead) throw new HttpError(404, 'NOT_FOUND', 'Lead no encontrado');
  return lead;
}

/** Asigna al agente con menos negocios abiertos. */
export async function pickAgent(): Promise<string | null> {
  const agents = await prisma.user.findMany({
    where: { role: 'SALES_AGENT' },
    select: { id: true, _count: { select: { leads: { where: { stage: { notIn: ['WON', 'LOST'] } } } } } },
  });
  agents.sort((a, b) => a._count.leads - b._count.leads);
  return agents[0]?.id ?? null;
}

export async function createLead(data: CreateLeadDto, initialEvent?: 'FORM_SUBMIT') {
  return prisma.$transaction(async (tx) => {
    const lead = await tx.lead.create({ data });
    await recordEvent(tx, lead.id, 'LEAD_CREATED', 'Lead creado');
    if (initialEvent) await recordEvent(tx, lead.id, initialEvent, 'Formulario enviado');
    return tx.lead.findUniqueOrThrow({ where: { id: lead.id }, include: leadInclude });
  });
}

export async function changeStage(actor: Actor, id: string, to: Stage, expected?: Stage) {
  await assertAccess(actor, id);
  const { from, lead } = await prisma.$transaction(async (tx) => {
    await lockLead(tx, id);
    const current = await tx.lead.findUniqueOrThrow({ where: { id } });
    if (expected && current.stage !== expected && current.stage !== to) {
      throw new HttpError(409, 'STAGE_CONFLICT', 'Otra persona movió este lead. Se recargó el tablero.');
    }
    if (current.stage !== to) {
      await tx.lead.update({ where: { id }, data: { stage: to, lastInteractionAt: new Date() } });
      await tx.stageTransition.create({
        data: { leadId: id, fromStage: current.stage, toStage: to, changedById: actor.id },
      });
      await recordEvent(tx, id, 'STAGE_CHANGED', `Etapa: ${current.stage} → ${to}`);
    }
    const updated = await tx.lead.findUniqueOrThrow({ where: { id }, include: leadInclude });
    return { from: current.stage, lead: updated };
  });
  if (from !== to) emitStageChanged({ leadId: id, from, to });
  return lead;
}

export async function refreshScore(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await lockLead(tx, id);
  await tx.lead.update({ where: { id }, data: { leadScore: await computeScore(tx, id) } });
}
