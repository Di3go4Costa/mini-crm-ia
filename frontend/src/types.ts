export const STAGES = ['NEW', 'CONTACTED', 'NEGOTIATION', 'WON', 'LOST'] as const;
export type Stage = (typeof STAGES)[number];
export const SOURCES = ['META_ADS', 'GOOGLE_ADS', 'ORGANIC', 'REFERRAL', 'WHATSAPP'] as const;
export type CampaignSource = (typeof SOURCES)[number];
export const INTERACTIONS = ['EMAIL_OPEN', 'FORM_SUBMIT', 'QUOTE_REQUEST', 'MEETING_BOOKED', 'REPLY'] as const;
export type InteractionType = (typeof INTERACTIONS)[number];
export const TONES = ['consultivo', 'directo', 'seguimiento'] as const;
export type Tone = (typeof TONES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  NEW: 'Nuevo', CONTACTED: 'Contactado', NEGOTIATION: 'Negociación', WON: 'Ganado', LOST: 'Perdido',
};
export const SOURCE_LABEL: Record<CampaignSource, string> = {
  META_ADS: 'Meta Ads', GOOGLE_ADS: 'Google Ads', ORGANIC: 'Orgánico', REFERRAL: 'Referido', WHATSAPP: 'WhatsApp',
};
export const EVENT_LABEL: Record<InteractionType, string> = {
  EMAIL_OPEN: 'Abrió correo', FORM_SUBMIT: 'Envió formulario', QUOTE_REQUEST: 'Pidió cotización',
  MEETING_BOOKED: 'Agendó reunión', REPLY: 'Respondió',
};

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'SALES_AGENT';
}
export interface Session {
  accessToken: string;
  user: User;
}
export interface Lead {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  company: string | null;
  campaignSource: CampaignSource;
  budgetEstimated: number;
  stage: Stage;
  leadScore: number;
  assignedToId: string | null;
  assignedTo: { id: string; fullName: string } | null;
  notes: string | null;
  lastInteractionAt: string | null;
  createdAt: string;
}
export interface LeadEvent {
  id: string;
  type: string;
  description: string;
  points: number;
  scoreAfter: number;
  createdAt: string;
}
export interface LeadDetail extends Lead {
  events: LeadEvent[];
}
export interface NewLead {
  fullName: string;
  email: string;
  phone?: string;
  company?: string;
  campaignSource: CampaignSource;
  budgetEstimated: number;
  notes?: string;
}
export interface EmailDraft {
  subject: string;
  body: string;
  source: 'gemini' | 'openai' | 'template';
}
export interface Funnel {
  total: number;
  stages: { stage: Stage; count: number; value: number }[];
  conversions: { from: Stage; to: Stage; rate: number }[];
  winRate: number;
  pipelineValue: number;
  weightedPipelineValue: number;
  topSources: { source: CampaignSource; leads: number; avgScore: number }[];
}

export const money = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
