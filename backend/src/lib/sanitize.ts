import { z } from 'zod';

/** Quita etiquetas HTML y caracteres de control. React además escapa al renderizar. */
export function clean(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export const text = (min: number, max: number) =>
  z.string().max(max).transform(clean).pipe(z.string().min(min));

export const emailSchema = z.string().trim().toLowerCase().email().max(160);
