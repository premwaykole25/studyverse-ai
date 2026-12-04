import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../.env');
const localEnvPath = path.resolve(__dirname, '../.env');

dotenv.config({ path: rootEnvPath, override: false });
dotenv.config({ path: localEnvPath, override: false });

export const config = {
  port: Number(process.env.PORT) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  maxFileSizeBytes: 20 * 1024 * 1024, // 20 MB
  maxTextLength: 250_000,
};

export function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'your_gemini_api_key_here') {
    return undefined;
  }
  return key;
}

export function isAiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}
