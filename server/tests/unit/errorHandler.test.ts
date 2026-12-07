import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError, errorHandler } from '../../src/middleware/errorHandler.js';

function createMockRes() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  return { status, json };
}

describe('errorHandler middleware', () => {
  const req = {} as Request;
  const next = vi.fn() as NextFunction;

  it('formats AppError cleanly with statusCode and details', () => {
    const res = createMockRes();
    const err = new AppError('Room missing', {
      statusCode: 404,
      code: 'ROOM_NOT_FOUND',
      details: { code: 'SV-9999' },
    });
    errorHandler(err, req, res as unknown as Response, next);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'ROOM_NOT_FOUND',
        message: 'Room missing',
        retryable: false,
        details: { code: 'SV-9999' },
      },
    });
  });

  it('handles Multer LIMIT_FILE_SIZE errors with friendly message', () => {
    const res = createMockRes();
    const err = new multer.MulterError('LIMIT_FILE_SIZE');
    errorHandler(err, req, res as unknown as Response, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: 'UPLOAD_ERROR',
        message: 'File exceeds the 20 MB maximum size limit.',
        retryable: false,
      },
    });
  });

  it('maps ZodError into VALIDATION_ERROR with path details', () => {
    const res = createMockRes();
    const result = z.object({ title: z.string().min(3) }).safeParse({ title: 'a' });
    expect(result.success).toBe(false);
    if (!result.success) {
      errorHandler(result.error, req, res as unknown as Response, next);
    }
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error.code).toBe('VALIDATION_ERROR');
  });

  it('maps malformed JSON SyntaxError to 400 INVALID_JSON', () => {
    const res = createMockRes();
    const err = Object.assign(new SyntaxError('Unexpected token'), { body: '{bad' });
    errorHandler(err, req, res as unknown as Response, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error.code).toBe('INVALID_JSON');
  });

  it('scrubs leaked API keys from unexpected generic errors', () => {
    const res = createMockRes();
    const err = new Error('Crash connecting with AQ.Ab8SecretLeakedKey1234567890abcdef');
    errorHandler(err, req, res as unknown as Response, next);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json.mock.calls[0][0].error.message).not.toContain('AQ.Ab8Secret');
    expect(res.json.mock.calls[0][0].error.message).toContain('[REDACTED]');
  });
});
