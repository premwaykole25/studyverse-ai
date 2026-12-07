import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiClientError,
  checkServerHealth,
  submitPastedMaterial,
  uploadMaterialFile,
} from '../src/lib/api';

describe('API client utilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('parses health JSON response and propagates structured errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', aiConfigured: true, model: 'gemini-3.5-flash-lite' }),
      })
    );

    const health = await checkServerHealth();
    expect(health.status).toBe('ok');
    expect(health.aiConfigured).toBe(true);
  });

  it('maps HTTP 413 JSON failures and network rejections to ApiClientError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 413,
        json: async () => null,
      })
    );

    await expect(submitPastedMaterial({ title: 'Test', text: 'A'.repeat(40) })).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      status: 413,
    });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(checkServerHealth()).rejects.toMatchObject({
      code: 'SERVER_UNREACHABLE',
      status: 0,
      retryable: true,
    });
  });

  it('handles XHR 413 payload error cleanly during file upload', async () => {
    class MockXHR {
      status = 413;
      responseText = 'Request Entity Too Large';
      upload: { onprogress?: (e: ProgressEvent) => void } = {};
      onload?: () => void;
      onerror?: () => void;
      open() {}
      send() {
        this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 } as ProgressEvent);
        this.onload?.();
      }
    }

    vi.stubGlobal('XMLHttpRequest', MockXHR);
    const file = new File(['hello'], 'huge.pdf', { type: 'application/pdf' });

    await expect(uploadMaterialFile(file)).rejects.toThrow(ApiClientError);
    await expect(uploadMaterialFile(file)).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      status: 413,
    });
  });
});
