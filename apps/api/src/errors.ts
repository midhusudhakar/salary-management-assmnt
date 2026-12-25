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
  // The database makes the final decision about uniqueness, so two requests at once cannot both win.
  if (error?.constraint === 'employees_email_key') {
    return new AppError(409, 'This email address is already in use', { email: 'Is already in use' });
  }
  if (error?.constraint === 'employees_country_code_fkey') {
    return new AppError(422, 'Some fields are not valid', { countryCode: 'Is not supported' });
  }
  if (error?.type === 'entity.parse.failed') return new AppError(400, 'The request is not valid JSON');
  if (error?.type === 'entity.too.large') return new AppError(413, 'The file is too large. The maximum is 5 MB.');
  return new AppError(500, 'Something went wrong. Please try again.');
}
