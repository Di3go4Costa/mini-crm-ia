import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { HttpError } from '../../lib/errors';
import { asyncHandler } from '../../middleware/asyncHandler';
import { currentUser, requireAuth, requireRole } from '../../middleware/auth';
import { copilotLimiter } from '../../middleware/rateLimit';
import { draftEmail } from '../../services/aiCopyService';
import { sendMail } from '../../services/mailService';
import { recordEvent } from '../../services/scoringService';
import {
  createLeadSchema,
  draftSchema,
  eventSchema,
  idParam,
  listQuerySchema,
  sendSchema,
  stageSchema,
  updateLeadSchema,
} from './leads.schemas';
import {
  assertAccess,
  changeStage,
  createLead,
  leadInclude,
  refreshScore,
  scopeFor,
  toDto,
} from './leads.service';

export const leadsRouter = Router();
leadsRouter.use(requireAuth);

leadsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = listQuerySchema.parse(req.query);
    const leads = await prisma.lead.findMany({
      where: {
        AND: [
          scopeFor(currentUser(req)),
          { campaignSource: q.source, stage: q.stage },
          q.minScore !== undefined ? { leadScore: { gte: q.minScore } } : {},
          q.search
            ? {
                OR: (['fullName', 'email', 'company'] as const).map((field) => ({
                  [field]: { contains: q.search, mode: 'insensitive' },
                })),
              }
            : {},
        ],
      },
      include: leadInclude,
      orderBy: [{ leadScore: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
    res.json(leads.map(toDto));
  }),
);

leadsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const actor = currentUser(req);
    const body = createLeadSchema.parse(req.body);
    const assignedToId = actor.role === 'ADMIN' ? body.assignedToId : actor.id;
    res.status(201).json(toDto(await createLead({ ...body, assignedToId })));
  }),
);

leadsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const lead = await assertAccess(currentUser(req), id);
    const events = await prisma.leadEvent.findMany({
      where: { leadId: id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ ...toDto(lead), events });
  }),
);

leadsRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const actor = currentUser(req);
    const { id } = idParam.parse(req.params);
    const body = updateLeadSchema.parse(req.body);
    if (actor.role !== 'ADMIN' && body.assignedToId !== undefined) {
      throw new HttpError(403, 'FORBIDDEN', 'Solo un admin puede reasignar leads');
    }
    await assertAccess(actor, id);
    const lead = await prisma.$transaction(async (tx) => {
      await tx.lead.update({ where: { id }, data: body });
      await refreshScore(tx, id);
      return tx.lead.findUniqueOrThrow({ where: { id }, include: leadInclude });
    });
    res.json(toDto(lead));
  }),
);

leadsRouter.delete(
  '/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    await prisma.lead.delete({ where: { id: idParam.parse(req.params).id } });
    res.status(204).end();
  }),
);

leadsRouter.patch(
  '/:id/stage',
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { stage, expectedStage } = stageSchema.parse(req.body);
    res.json(toDto(await changeStage(currentUser(req), id, stage, expectedStage)));
  }),
);

leadsRouter.post(
  '/:id/events',
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { type, description } = eventSchema.parse(req.body);
    await assertAccess(currentUser(req), id);
    await prisma.$transaction((tx) => recordEvent(tx, id, type, description || 'Interacción registrada'));
    res.status(201).json(toDto(await assertAccess(currentUser(req), id)));
  }),
);

leadsRouter.post(
  '/:id/draft-email',
  copilotLimiter,
  asyncHandler(async (req, res) => {
    const actor = currentUser(req);
    const { id } = idParam.parse(req.params);
    const { tone } = draftSchema.parse(req.body);
    const lead = await assertAccess(actor, id);
    const [sender, events] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: actor.id } }),
      prisma.leadEvent.findMany({ where: { leadId: id }, orderBy: { createdAt: 'desc' }, take: 5 }),
    ]);
    // Se envía al proveedor solo lo necesario (sin correo ni teléfono).
    res.json(
      await draftEmail(
        {
          fullName: lead.fullName,
          company: lead.company,
          campaignSource: lead.campaignSource,
          stage: lead.stage,
          budgetEstimated: lead.budgetEstimated.toNumber(),
          notes: lead.notes,
          recentEvents: events.map((e) => e.description),
          senderName: sender.fullName,
        },
        tone,
      ),
    );
  }),
);

leadsRouter.post(
  '/:id/send-email',
  copilotLimiter,
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { subject, body } = sendSchema.parse(req.body);
    const lead = await assertAccess(currentUser(req), id);
    const mode = await sendMail({ to: lead.email, subject, text: body });
    await prisma.$transaction((tx) => recordEvent(tx, id, 'EMAIL_SENT', `Correo enviado: ${subject}`));
    res.json({ sent: true, mode });
  }),
);
