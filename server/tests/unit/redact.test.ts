import { describe, expect, it } from 'vitest';
import { redactSecrets } from '../../src/utils/redact.js';

describe('redactSecrets', () => {
  it('redacts legacy AIza Gemini API keys', () => {
    const msg = 'Failed request with key AIzaSyDummyKeyValue1234567890abcdef in query';
    expect(redactSecrets(msg)).toBe('Failed request with key [REDACTED] in query');
  });

  it('redacts AQ. Gemini API keys', () => {
    const msg = 'Auth rejected for AQ.Ab8DummyTestKey1234567890abcdefghijklmnop';
    expect(redactSecrets(msg)).toBe('Auth rejected for [REDACTED]');
  });

  it('redacts Bearer authorization tokens', () => {
    const msg = 'Header Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9';
    expect(redactSecrets(msg)).toBe('Header Authorization: Bearer [REDACTED]');
  });

  it('preserves normal diagnostic strings without false redaction', () => {
    const msg = 'Validation failed on field question: minimum 5 characters required.';
    expect(redactSecrets(msg)).toBe(msg);
  });
});
