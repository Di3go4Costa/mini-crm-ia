import 'dotenv/config';
import { z } from 'zod';

const optional = z.string().optional().transform((v) => (v ? v : undefined));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  WEBHOOK_SECRET: z.string().min(16),
  AI_PROVIDER: z.enum(['none', 'gemini', 'openai']).default('none'),
  AI_API_KEY: optional,
  AI_MODEL: optional,
  MAIL_PROVIDER: z.enum(['mock', 'resend', 'smtp']).default('mock'),
  MAIL_FROM: z.string().default('Agencia <hola@example.com>'),
  RESEND_API_KEY: optional,
  SMTP_URL: optional,
  OUTBOUND_WEBHOOK_URL: optional,
});

export const env = schema.parse(process.env);
