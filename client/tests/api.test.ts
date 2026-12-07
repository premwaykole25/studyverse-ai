import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiClientError,
  checkServerHealth,
  createRoomApi,
  generateFlashcardsApi,
  generateMindMapApi,
  generateNotesApi,
  generateQuizApi,
  generateRevisionSheetApi,
  importYouTubeMaterial,
  joinRoomApi,
  listRoomsApi,
  postRoomMessageApi,
  regenerateNoteSectionApi,
  sendTutorMessageApi,
  submitPastedMaterial,
  submitRoomQuizScoreApi,
  uploadMaterialFile,
} from '../src/lib/api';

function mockFetchJson(body: unknown, ok = true, status = 200) {
  const fn = vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('API client utilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('parses health JSON response and propagates structured errors', async () => {
    mockFetchJson({ status: 'ok', aiConfigured: true, model: 'gemini-3.5-flash-lite' });

    const health = await checkServerHealth();
    expect(health.status).toBe('ok');
    expect(health.aiConfigured).toBe(true);
  });

  it('maps HTTP 413, structured backend JSON errors, and network rejections to ApiClientError', async () => {
    mockFetchJson(null, false, 413);

    await expect(submitPastedMaterial({ title: 'Test', text: 'A'.repeat(40) })).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      status: 413,
    });

    mockFetchJson(
      { error: { code: 'AI_SERVICE_BUSY', message: 'Busy right now', retryable: true } },
      false,
      503
    );
    await expect(
      generateNotesApi({ title: 'Test', content: 'A'.repeat(40), mode: 'quick' })
    ).rejects.toMatchObject({
      code: 'AI_SERVICE_BUSY',
      status: 503,
      retryable: true,
    });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(checkServerHealth()).rejects.toMatchObject({
      code: 'SERVER_UNREACHABLE',
      status: 0,
      retryable: true,
    });
  });

  it('handles XHR 413 and successful upload responses cleanly', async () => {
    class MockErrorXHR {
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

    vi.stubGlobal('XMLHttpRequest', MockErrorXHR);
    const file = new File(['hello'], 'huge.pdf', { type: 'application/pdf' });

    await expect(uploadMaterialFile(file)).rejects.toThrow(ApiClientError);
    await expect(uploadMaterialFile(file)).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      status: 413,
    });

    class MockSuccessXHR {
      status = 200;
      responseText = JSON.stringify({
        success: true,
        material: {
          title: 'Notes',
          sourceType: 'txt',
          extractedText: 'Sample notes',
          wordCount: 2,
          fileName: 'notes.txt',
          fileSize: 12,
        },
      });
      upload: { onprogress?: (e: ProgressEvent) => void } = {};
      onload?: () => void;
      open() {}
      send() {
        this.onload?.();
      }
    }

    const onProgress = vi.fn();
    vi.stubGlobal('XMLHttpRequest', MockSuccessXHR);
    const okRes = await uploadMaterialFile(new File(['Sample notes'], 'notes.txt'), onProgress);
    expect(okRes.success).toBe(true);
    expect(onProgress).toHaveBeenCalledWith(100);
  });

  it('dispatches AI studio and Study Room API calls with expected payloads', async () => {
    const fetchMock = mockFetchJson({ success: true, data: {} });

    await submitPastedMaterial({ title: 'Bio', text: 'Cells divide via mitosis.' });
    await importYouTubeMaterial('https://youtu.be/dQw4w9WgXcQ');
    await regenerateNoteSectionApi({ title: 'Bio', content: 'Cells...', sectionKey: 'summary', currentValue: 'x' });
    await generateFlashcardsApi({ title: 'Bio', content: 'Cells...', count: 8 });
    await generateQuizApi({ title: 'Bio', content: 'Cells...', difficulty: 'medium', count: 5, questionType: 'mixed' });
    await sendTutorMessageApi({ title: 'Bio', content: 'Cells...', message: 'Why?', history: [], language: 'en', mode: 'standard' });
    await generateMindMapApi({ title: 'Bio', content: 'Cells...' });
    await generateRevisionSheetApi({ title: 'Bio', content: 'Cells...' });
    await listRoomsApi();
    await createRoomApi({ name: 'Bio Room', subject: 'Biology', hostName: 'Prem', hostInitials: 'PR' });
    await joinRoomApi({ code: 'SV-1234', memberName: 'Sam', memberInitials: 'SM' });
    await submitRoomQuizScoreApi('SV-1234', { memberName: 'Sam', memberInitials: 'SM', scorePercent: 90 });
    await postRoomMessageApi('SV-1234', { author: 'Sam', initials: 'SM', text: 'Hello team!' });

    expect(fetchMock).toHaveBeenCalledTimes(13);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      '/api/materials/text',
      '/api/materials/youtube',
      '/api/ai/notes/regenerate-section',
      '/api/ai/flashcards',
      '/api/ai/quiz',
      '/api/ai/tutor',
      '/api/ai/mindmap',
      '/api/ai/revision',
      '/api/rooms',
      '/api/rooms',
      '/api/rooms/join',
      '/api/rooms/SV-1234/submit-quiz',
      '/api/rooms/SV-1234/messages',
    ]);
  });
});
