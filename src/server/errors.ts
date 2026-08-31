import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(public status: number, message: string, public code = 'REQUEST_ERROR', public details?: unknown) { super(message); }
}

export const notFound: RequestHandler = (_req, _res, next) => next(new AppError(404, 'The requested resource was not found.', 'NOT_FOUND'));
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  void next;
  if (error instanceof ZodError) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Please correct the invalid fields.', details: error.flatten() } });
  if (error instanceof AppError) return res.status(error.status).json({ success: false, error: { code: error.code, message: error.message, details: error.details } });
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'A record with these details already exists.' } });
    if (error.code === 'P2025') return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'The requested record was not found.' } });
  }
  console.error(error);
  return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
};
