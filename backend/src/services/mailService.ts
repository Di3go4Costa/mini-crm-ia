import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { HttpError } from '../lib/errors';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}
export type MailMode = 'mock' | 'resend' | 'smtp';

export async function sendMail(mail: Mail): Promise<MailMode> {
  try {
    if (env.MAIL_PROVIDER === 'resend' && env.RESEND_API_KEY) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.MAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Resend respondió ${res.status}`);
      return 'resend';
    }
    if (env.MAIL_PROVIDER === 'smtp' && env.SMTP_URL) {
      await nodemailer.createTransport(env.SMTP_URL).sendMail({ from: env.MAIL_FROM, ...mail });
      return 'smtp';
    }
  } catch (error) {
    console.error('[mail]', error);
    throw new HttpError(502, 'MAIL_FAILED', 'No se pudo enviar el correo');
  }
  console.info(`[mail:mock] Para: ${mail.to} | Asunto: ${mail.subject}`);
  return 'mock';
}
