/**
 * Redacts API keys and authorization tokens from untrusted error strings
 * before logging or returning responses to clients.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(/AIza[0-9A-Za-z\-_]{16,}/g, '[REDACTED]')
    .replace(/AQ\.[0-9A-Za-z\-_]{16,}/g, '[REDACTED]')
    .replace(/Bearer\s+[0-9A-Za-z\-_.~+/=]{12,}/gi, 'Bearer [REDACTED]');
}
