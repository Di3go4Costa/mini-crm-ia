import { Prisma, type LeadEventType, type Stage } from '@prisma/client';
import { createHmac } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { sendMail } from './mailService';

export interface StageChanged {
  leadId: string;
  from: Stage;
  to: Stage;
}

export const domainEvents = new EventEmitter();
export const emitStageChanged = (event: StageChanged) => domainEvents.emit('lead.stageChanged', event);

/** Reserva la automatización con una clave única: se ejecuta una sola vez por lead. */
async function claim(leadId: string, type: LeadEventType, description: string): Promise<string | null> {
  try {
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });
    const event = await prisma.leadEvent.create({
      data: { leadId, type, description, scoreAfter: lead.leadScore, dedupeKey: `${type}:${leadId}` },
    });
    return event.id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
    throw error;
  }
}

async function sendWelcome(leadId: string): Promise<void> {
  const eventId = await claim(leadId, 'WELCOME_EMAIL', 'Correo de bienvenida enviado');
  if (!eventId) return;
  try {
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });
    await sendMail({
      to: lead.email,
      subject: '¡Bienvenido! Ya estamos trabajando en tu solicitud',
      text: `Hola ${lead.fullName},\n\nGracias por tu interés. Un asesor te acompañará en los siguientes pasos.`,
    });
  } catch (error) {
    await prisma.leadEvent.delete({ where: { id: eventId } }); // permite reintentar
    throw error;
  }
}

async function notifyOutbound(event: StageChanged): Promise<void> {
  if (!env.OUTBOUND_WEBHOOK_URL) return;
  const body = JSON.stringify({ type: 'lead.stageChanged', ...event });
  const signature = createHmac('sha256', env.WEBHOOK_SECRET).update(body).digest('hex');
  await fetch(env.OUTBOUND_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-signature': signature },
    body,
    signal: AbortSignal.timeout(5_000),
  });
}

async function handleStageChanged(event: StageChanged): Promise<void> {
  if (event.from === 'NEW' && event.to === 'CONTACTED') await sendWelcome(event.leadId);
  if (event.from === 'NEGOTIATION' && event.to === 'WON') {
    await claim(event.leadId, 'CONVERSION', 'Hito de conversión: negocio ganado');
  }
  await notifyOutbound(event);
}

// Se ejecuta después del commit: un fallo aquí no revierte el cambio de etapa.
domainEvents.on('lead.stageChanged', (event: StageChanged) => {
  handleStageChanged(event).catch((error: unknown) => console.error('[automation]', error));
});
