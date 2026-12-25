import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

/** An error whose message is safe to show to the user. fields maps a form field to its problem. */
export class AppError extends Error {
  constructor(readonly status: number, message: string, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

/** Every error leaves the API in one shape: { error: { message, fields } } */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const { status, message, fields } = toAppError(error);
  if (status === 500) console.error(error);
  res.status(status).json({ error: { message, fields } });
};

function toAppError(error: any): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    const fields = Object.fromEntries(error.issues.map((issue) => [issue.path.join('.'), issue.message]));
    return new AppError(422, 'Some fields are not valid', fields);
  }
  return new AppError(500, 'Something went wrong. Please try again.');
}
