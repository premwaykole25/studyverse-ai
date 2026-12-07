import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { redactSecrets } from '../utils/redact.js';

export class AppError extends Error {
  statusCode: number;
  code: string;
  retryable: boolean;
  details?: unknown;

  constructor(
    message: string,
    options: { statusCode?: number; code?: string; retryable?: boolean; details?: unknown } = {}
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = options.statusCode ?? 400;
    this.code = options.code ?? 'BAD_REQUEST';
    this.retryable = options.retryable ?? false;
    this.details = options.details;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        retryable: err.retryable,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File exceeds the 20 MB maximum size limit.'
        : `Upload error: ${err.message}`;
    res.status(400).json({
      error: {
        code: 'UPLOAD_ERROR',
        message,
        retryable: false,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload.',
        retryable: false,
        details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body.',
        retryable: false,
      },
    });
    return;
  }

  const rawMessage = err instanceof Error ? err.message : 'An unexpected server error occurred.';
  // Scrub any accidental key-like patterns from error messages
  const safeMessage = redactSecrets(rawMessage);

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: safeMessage,
      retryable: true,
    },
  });
}
