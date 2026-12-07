import { URL } from 'url';
import app from '../server/dist/index.js';

export default function handler(req, res) {
  if (req.url && req.url.includes('__vercel_path=')) {
    const parsed = new URL(req.url, 'http://localhost');
    const subPath = parsed.searchParams.get('__vercel_path') || '';
    parsed.searchParams.delete('__vercel_path');
    const qs = parsed.searchParams.toString();
    req.url = `/api/${subPath}${qs ? `?${qs}` : ''}`;
  }
  return app(req, res);
}
