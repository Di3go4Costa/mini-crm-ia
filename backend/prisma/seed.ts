import { PrismaClient, type CampaignSource, type Stage } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { calculateScore, type InteractionType } from '../src/services/scoringEngine';

const prisma = new PrismaClient();
type Row = [string, string, CampaignSource, number, Stage, InteractionType[]];

const rows: Row[] = [
  ['Laura Gómez', 'Café Andino', 'META_ADS', 1500, 'NEW', ['FORM_SUBMIT']],
  ['Carlos Ruiz', 'Ferretería El Tornillo', 'GOOGLE_ADS', 800, 'NEW', []],
  ['Valentina Mora', 'Studio VM', 'ORGANIC', 2500, 'NEW', ['EMAIL_OPEN']],
  ['Andrés Peña', 'AutoPeña', 'WHATSAPP', 6000, 'NEW', ['FORM_SUBMIT', 'REPLY']],
  ['Diana Rojas', 'Clínica Sonrisa', 'REFERRAL', 7000, 'CONTACTED', ['EMAIL_OPEN', 'REPLY']],
  ['Julián Castro', 'GymFit', 'META_ADS', 3000, 'CONTACTED', ['EMAIL_OPEN']],
  ['Paola Niño', 'Moda Paola', 'WHATSAPP', 1200, 'CONTACTED', ['REPLY']],
  ['Santiago Vélez', 'Vélez Inmobiliaria', 'GOOGLE_ADS', 12000, 'CONTACTED', ['QUOTE_REQUEST']],
  ['Camila Torres', 'EcoHogar', 'REFERRAL', 15000, 'NEGOTIATION', ['MEETING_BOOKED', 'QUOTE_REQUEST', 'REPLY']],
  ['Felipe Ardila', 'Ardila Logística', 'GOOGLE_ADS', 9000, 'NEGOTIATION', ['QUOTE_REQUEST', 'EMAIL_OPEN']],
  ['Natalia Suárez', 'Dulce Nata', 'ORGANIC', 4000, 'NEGOTIATION', ['MEETING_BOOKED']],
  ['Ricardo León', 'León Abogados', 'REFERRAL', 11000, 'WON', ['MEETING_BOOKED', 'QUOTE_REQUEST']],
  ['Marcela Díaz', 'Flora Viva', 'META_ADS', 2200, 'WON', ['FORM_SUBMIT', 'MEETING_BOOKED']],
  ['Óscar Molina', 'TechMolina', 'GOOGLE_ADS', 5500, 'WON', ['QUOTE_REQUEST', 'REPLY']],
  ['Sofía Herrera', 'Herrera Eventos', 'WHATSAPP', 900, 'LOST', ['REPLY']],
  ['Mateo Cárdenas', 'BiciCity', 'META_ADS', 400, 'LOST', []],
];
const PATH: Stage[] = ['NEW', 'CONTACTED', 'NEGOTIATION', 'WON'];

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('El seed borra datos: no usar en producción');
  await prisma.lead.deleteMany();
  await prisma.user.deleteMany();

  const make = async (email: string, fullName: string, password: string, role: 'ADMIN' | 'SALES_AGENT') =>
    prisma.user.create({ data: { email, fullName, role, passwordHash: await bcrypt.hash(password, 10) } });
  await make('admin@agencia.test', 'Admin Agencia', 'Admin123!', 'ADMIN');
  const agent = await make('agente@agencia.test', 'Agente Comercial', 'Agente123!', 'SALES_AGENT');

  for (const [i, [fullName, company, campaignSource, budget, stage, events]] of rows.entries()) {
    const createdAt = new Date(Date.now() - (i + 1) * 2 * 86_400_000);
    const lastInteractionAt = new Date(Date.now() - (i % 6) * 86_400_000);
    const phone = i % 3 === 0 ? null : `+57300000${String(1000 + i)}`;
    const score = calculateScore({
      campaignSource, budgetEstimated: budget, phone, company,
      eventTypes: events, lastInteractionAt, createdAt,
    });
    // Los primeros 12 leads son del agente; el resto queda para el admin.
    const lead = await prisma.lead.create({
      data: {
        fullName, company, campaignSource, stage, phone, createdAt, lastInteractionAt,
        email: `lead${i + 1}@example.com`,
        budgetEstimated: budget,
        leadScore: score,
        assignedToId: i < 12 ? agent.id : null,
        notes: 'Dato de demostración.',
      },
    });
    await prisma.leadEvent.createMany({
      data: [
        { leadId: lead.id, type: 'LEAD_CREATED', description: 'Lead creado', scoreAfter: score, createdAt },
        ...events.map((type) => ({ leadId: lead.id, type, description: 'Interacción registrada', scoreAfter: score })),
      ],
    });
    const path = stage === 'LOST' ? (['NEW', 'CONTACTED', 'LOST'] as Stage[]) : PATH.slice(0, PATH.indexOf(stage) + 1);
    for (let s = 1; s < path.length; s++) {
      await prisma.stageTransition.create({
        data: { leadId: lead.id, fromStage: path[s - 1] as Stage, toStage: path[s] as Stage },
      });
    }
  }
  console.log(`Seed listo: 2 usuarios y ${rows.length} leads`);
}

main().finally(() => prisma.$disconnect());
