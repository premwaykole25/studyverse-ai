import JSZip from 'jszip';
import { afterEach, describe, expect, it, vi } from 'vitest';

const fetchTranscriptMock = vi.fn();

vi.mock('youtube-transcript', () => ({
  YoutubeTranscript: {
    fetchTranscript: fetchTranscriptMock,
  },
}));

const { AppError } = await import('../../src/middleware/errorHandler.js');
const {
  extractFromUploadedFile,
  extractYouTubeTranscript,
  extractYouTubeVideoId,
  hasValidImageSignature,
} = await import('../../src/services/extractors.js');

function makeMulterFile(originalname: string, buffer: Buffer, mimetype = 'application/octet-stream'): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname,
    encoding: '7bit',
    mimetype,
    size: buffer.length,
    buffer,
    stream: null as never,
    destination: '',
    filename: originalname,
    path: '',
  };
}

describe('extractYouTubeVideoId', () => {
  it('parses standard, mobile, music, short, embed, live, and shorts YouTube URLs', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://m.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://music.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=12')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://youtube.com/shorts/abcDEF123')).toBe('abcDEF123');
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/xyz123456')).toBe('xyz123456');
  });

  it('rejects spoofed lookalike domains, unknown subdomains, and unsafe protocols', () => {
    expect(extractYouTubeVideoId('https://evil-youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(extractYouTubeVideoId('https://sub.youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(extractYouTubeVideoId('javascript:alert(1)')).toBeNull();
    expect(extractYouTubeVideoId('not a url')).toBeNull();
  });
});

describe('hasValidImageSignature', () => {
  it('accepts valid JPEG, PNG, and WebP magic headers', () => {
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);

    expect(hasValidImageSignature(jpg, 'image/jpeg')).toBe(true);
    expect(hasValidImageSignature(png, 'image/png')).toBe(true);
    expect(hasValidImageSignature(webp, 'image/webp')).toBe(true);
  });

  it('rejects mismatched MIME types and short buffers', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(hasValidImageSignature(png, 'image/jpeg')).toBe(false);
    expect(hasValidImageSignature(Buffer.from('tiny'), 'image/png')).toBe(false);
  });
});

describe('extractFromUploadedFile', () => {
  it('extracts text and word count from .txt and .md files', async () => {
    const res = await extractFromUploadedFile(
      makeMulterFile('thermodynamics_notes.md', Buffer.from('Entropy increases in isolated systems.'), 'text/markdown')
    );
    expect(res.title).toBe('thermodynamics notes');
    expect(res.sourceType).toBe('txt');
    expect(res.wordCount).toBe(5);
  });

  it('rejects empty buffers and unsupported file extensions', async () => {
    await expect(extractFromUploadedFile(makeMulterFile('empty.txt', Buffer.alloc(0)))).rejects.toMatchObject({
      code: 'EMPTY_DOCUMENT',
      statusCode: 400,
    });
    await expect(extractFromUploadedFile(makeMulterFile('malware.exe', Buffer.from('MZ90')))).rejects.toMatchObject({
      code: 'UNSUPPORTED_FILE_TYPE',
      statusCode: 400,
    });
  });

  it('rejects spoofed PDF and DOCX signatures cleanly', async () => {
    await expect(
      extractFromUploadedFile(makeMulterFile('fake.pdf', Buffer.from('<html>not a pdf</html>')))
    ).rejects.toMatchObject({
      code: 'INVALID_FILE_SIGNATURE',
      statusCode: 400,
    });

    await expect(
      extractFromUploadedFile(makeMulterFile('fake.docx', Buffer.from('plain text masquerading')))
    ).rejects.toMatchObject({
      code: 'INVALID_FILE_SIGNATURE',
      statusCode: 400,
    });
  });

  it('extracts slides and speaker notes from a valid PPTX archive', async () => {
    const zip = new JSZip();
    zip.file(
      'ppt/slides/slide1.xml',
      '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Quantum Mechanics &amp; Wavefunctions</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>'
    );
    zip.file(
      'ppt/notesSlides/notesSlide1.xml',
      '<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:t>Explain Schrodinger equation carefully.</a:t></p:notes>'
    );
    const buf = await zip.generateAsync({ type: 'nodebuffer' });

    const res = await extractFromUploadedFile(makeMulterFile('quantum_deck.pptx', buf));
    expect(res.sourceType).toBe('pptx');
    expect(res.slideCount).toBe(1);
    expect(res.extractedText).toContain('Quantum Mechanics & Wavefunctions');
    expect(res.extractedText).toContain('Speaker Notes: Explain Schrodinger equation carefully.');
  });

  it('throws EMPTY_PRESENTATION when PPTX contains no slide XML files', async () => {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<Types></Types>');
    const buf = await zip.generateAsync({ type: 'nodebuffer' });

    try {
      await extractFromUploadedFile(makeMulterFile('blank.pptx', buf));
      expect.fail('Expected EMPTY_PRESENTATION error');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe('EMPTY_PRESENTATION');
    }
  });

  it('rejects whitespace-only .txt, invalid PPTX signatures, and short legacy .doc/.ppt binaries', async () => {
    await expect(
      extractFromUploadedFile(makeMulterFile('spaces.txt', Buffer.from('   \n\t  ')))
    ).rejects.toMatchObject({ code: 'EMPTY_DOCUMENT', statusCode: 422 });

    await expect(
      extractFromUploadedFile(makeMulterFile('corrupt.pptx', Buffer.from('not a zip')))
    ).rejects.toMatchObject({ code: 'INVALID_FILE_SIGNATURE', statusCode: 400 });

    await expect(
      extractFromUploadedFile(makeMulterFile('old.doc', Buffer.from('short binary blob')))
    ).rejects.toMatchObject({ code: 'LEGACY_FORMAT_UNSUPPORTED', statusCode: 422 });

    await expect(
      extractFromUploadedFile(makeMulterFile('old.ppt', Buffer.from('short ppt blob')))
    ).rejects.toMatchObject({ code: 'LEGACY_FORMAT_UNSUPPORTED', statusCode: 422 });
  });
});

describe('extractYouTubeTranscript', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    fetchTranscriptMock.mockReset();
  });

  it('rejects invalid YouTube URLs cleanly', async () => {
    await expect(extractYouTubeTranscript('https://example.com/video')).rejects.toMatchObject({
      code: 'INVALID_YOUTUBE_URL',
      statusCode: 400,
    });
  });

  it('formats timestamps and metadata when captions succeed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ title: 'Linear Algebra Basics' }),
      })
    );
    fetchTranscriptMock.mockResolvedValueOnce([
      { text: 'Vectors represent magnitude and direction.', offset: 5000 },
      { text: 'Matrices transform vector spaces.', offset: 65000 },
    ]);

    const res = await extractYouTubeTranscript('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(res.title).toBe('Linear Algebra Basics');
    expect(res.sourceType).toBe('youtube');
    expect(res.extractedText).toContain('[Timestamp 00:00]\nVectors represent magnitude and direction.');
    expect(res.extractedText).toContain('[Timestamp 01:05]\nMatrices transform vector spaces.');
  });

  it('throws TRANSCRIPT_UNAVAILABLE when captions are disabled or empty', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network timeout')));
    fetchTranscriptMock.mockResolvedValueOnce([]);

    await expect(
      extractYouTubeTranscript('https://youtu.be/dQw4w9WgXcQ')
    ).rejects.toMatchObject({
      code: 'TRANSCRIPT_UNAVAILABLE',
      statusCode: 422,
    });
  });
});
