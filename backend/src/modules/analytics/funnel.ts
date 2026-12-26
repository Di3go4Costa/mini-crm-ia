import type { CampaignSource, Stage } from '@prisma/client';

export const STAGES: Stage[] = ['NEW', 'CONTACTED', 'NEGOTIATION', 'WON', 'LOST'];
const PATH: Stage[] = ['NEW', 'CONTACTED', 'NEGOTIATION', 'WON'];
/** Probabilidad de cierre usada para el pipeline ponderado. */
const PROBABILITY: Record<Stage, number> = { NEW: 0.1, CONTACTED: 0.25, NEGOTIATION: 0.6, WON: 1, LOST: 0 };

export interface FunnelLead {
  stage: Stage;
  campaignSource: CampaignSource;
  leadScore: number;
  budget: number;
  visited: Stage[];
}

const round = (n: number) => Math.round(n * 10) / 10;

export function buildFunnel(leads: FunnelLead[]) {
  const counts = STAGES.map((stage) => {
    const inStage = leads.filter((l) => l.stage === stage);
    return { stage, count: inStage.length, value: inStage.reduce((s, l) => s + l.budget, 0) };
  });

  // Etapa más avanzada que alcanzó cada lead (saltar etapas cuenta como pasar por ellas).
  const furthest = leads.map((l) => Math.max(0, ...[l.stage, ...l.visited].map((s) => PATH.indexOf(s))));
  const reached = PATH.map((_, i) => furthest.filter((f) => f >= i).length);
  const conversions = PATH.slice(1).map((to, i) => {
    const base = reached[i] ?? 0;
    return { from: PATH[i] as Stage, to, rate: base ? round(((reached[i + 1] ?? 0) / base) * 100) : 0 };
  });

  const open = leads.filter((l) => l.stage !== 'WON' && l.stage !== 'LOST');
  const sources = new Map<CampaignSource, FunnelLead[]>();
  for (const l of leads) sources.set(l.campaignSource, [...(sources.get(l.campaignSource) ?? []), l]);

  return {
    total: leads.length,
    stages: counts,
    conversions,
    winRate: leads.length ? round((leads.filter((l) => l.stage === 'WON').length / leads.length) * 100) : 0,
    pipelineValue: open.reduce((s, l) => s + l.budget, 0),
    weightedPipelineValue: Math.round(open.reduce((s, l) => s + l.budget * PROBABILITY[l.stage], 0)),
    topSources: [...sources]
      .map(([source, list]) => ({
        source,
        leads: list.length,
        avgScore: round(list.reduce((s, l) => s + l.leadScore, 0) / list.length),
      }))
      .sort((a, b) => b.avgScore - a.avgScore),
  };
}
