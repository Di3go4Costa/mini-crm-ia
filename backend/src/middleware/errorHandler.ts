import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../lib/errors';

export const notFound: RequestHandler = (_req, _res, next) =>
  next(new HttpError(404, 'NOT_FOUND', 'Ruta no encontrada'));

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  const send = (status: number, code: string, message: string, details?: unknown) => {
    res.status(status).json({ error: { code, message, details } });
  };

  if (err instanceof ZodError) return send(400, 'VALIDATION_ERROR', 'Datos inválidos', err.flatten());
  if (err instanceof HttpError) return send(err.status, err.code, err.message);
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return send(409, 'CONFLICT', 'Ya existe un registro con ese valor');
    if (err.code === 'P2025') return send(404, 'NOT_FOUND', 'Registro no encontrado');
    if (err.code === 'P2003') return send(400, 'BAD_REFERENCE', 'Referencia inexistente');
  }
  // Errores de body-parser (JSON mal formado, cuerpo demasiado grande)
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = Number(err.status);
    if (status >= 400 && status < 500) return send(status, 'BAD_REQUEST', 'Solicitud inválida');
  }
  console.error(err);
  send(500, 'INTERNAL_ERROR', 'Error interno del servidor');
};
