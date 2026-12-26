import { describe, expect, it } from 'vitest';
import { buildFunnel } from '../src/modules/analytics/funnel';
import { calculateScore, type ScoringInput } from '../src/services/scoringEngine';

const now = new Date('2026-01-31T00:00:00Z');
const base: ScoringInput = {
  campaignSource: 'META_ADS', budgetEstimated: 0, phone: null, company: null,
  eventTypes: [], lastInteractionAt: now, createdAt: now,
};

describe('calculateScore', () => {
  it('parte de la fuente', () => expect(calculateScore(base, now)).toBe(8));
  it('limita las repeticiones de un evento', () =>
    expect(calculateScore({ ...base, eventTypes: Array(10).fill('EMAIL_OPEN') }, now)).toBe(17));
  it('penaliza la inactividad sin bajar de 0', () =>
    expect(calculateScore({ ...base, lastInteractionAt: new Date('2025-01-01') }, now)).toBe(0));
  it('no pasa de 100', () =>
    expect(
      calculateScore({
        ...base, campaignSource: 'REFERRAL', budgetEstimated: 50000, phone: '1', company: 'x',
        eventTypes: ['MEETING_BOOKED', 'QUOTE_REQUEST', 'REPLY', 'REPLY', 'FORM_SUBMIT'],
      }, now),
    ).toBe(100));
});

describe('buildFunnel', () => {
  it('calcula conversión con etapas saltadas y leads perdidos', () => {
    const f = buildFunnel([
      { stage: 'WON', campaignSource: 'ORGANIC', leadScore: 80, budget: 100, visited: [] },
      { stage: 'LOST', campaignSource: 'ORGANIC', leadScore: 20, budget: 50, visited: ['NEW', 'CONTACTED'] },
    ]);
    expect(f.conversions.map((c) => c.rate)).toEqual([100, 50, 100]);
    expect(f.pipelineValue).toBe(0);
  });
});
