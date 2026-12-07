import { afterEach, describe, expect, it } from 'vitest';
import { getGeminiApiKey, isAiConfigured } from '../../src/config.js';

describe('config helpers', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it('returns undefined when GEMINI_API_KEY is missing or placeholder', () => {
    delete process.env.GEMINI_API_KEY;
    expect(getGeminiApiKey()).toBeUndefined();
    expect(isAiConfigured()).toBe(false);

    process.env.GEMINI_API_KEY = '   your_gemini_api_key_here  ';
    expect(getGeminiApiKey()).toBeUndefined();
    expect(isAiConfigured()).toBe(false);
  });

  it('returns trimmed key and marks AI configured when key is provided', () => {
    process.env.GEMINI_API_KEY = '  AQ.TestSecretKeyValue1234567890  ';
    expect(getGeminiApiKey()).toBe('AQ.TestSecretKeyValue1234567890');
    expect(isAiConfigured()).toBe(true);
  });
});
