import path from 'path';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import { YoutubeTranscript } from 'youtube-transcript';
import { createRequire } from 'module';
import { AppError } from '../middleware/errorHandler.js';

const require = createRequire(import.meta.url);
// Import pdf-parse core lib directly to avoid its debug test-file loader on ESM startup
const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
  dataBuffer: Buffer
) => Promise<{ text: string; numpages: number; info?: Record<string, unknown> }>;

export interface ExtractionResult {
  title: string;
  sourceType: 'pdf' | 'pptx' | 'ppt' | 'docx' | 'doc' | 'txt' | 'youtube' | 'text';
  extractedText: string;
  wordCount: number;
  pageCount?: number;
  slideCount?: number;
  ocrRequired?: boolean;
  warning?: string;
  metadata?: Record<string, string | number | boolean>;
}

function cleanText(raw: string): string {
  return raw
    .split('\0')
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));
}

async function extractPdf(buffer: Buffer, baseTitle: string): Promise<ExtractionResult> {
  const parsed = await pdfParse(buffer);
  const text = cleanText(parsed.text || '');
  const pages = parsed.numpages || 1;
  const nonWsChars = text.replace(/\s+/g, '').length;

  // Detect scanned / image-only PDFs where text layer is absent
  if (nonWsChars < 40 || (pages > 1 && nonWsChars / pages < 20)) {
    return {
      title: baseTitle,
      sourceType: 'pdf',
      extractedText: text,
      wordCount: countWords(text),
      pageCount: pages,
      ocrRequired: true,
      warning:
        'This PDF appears to be scanned or image-based with little or no selectable text. Optical Character Recognition (OCR) is required to extract text from scanned pages. You can paste the chapter text or OCR output directly using the Paste Text tab.',
    };
  }

  return {
    title: baseTitle,
    sourceType: 'pdf',
    extractedText: text,
    wordCount: countWords(text),
    pageCount: pages,
    ocrRequired: false,
  };
}

async function extractDocx(buffer: Buffer, baseTitle: string): Promise<ExtractionResult> {
  const result = await mammoth.extractRawText({ buffer });
  const text = cleanText(result.value || '');
  if (!text) {
    throw new AppError('No readable text could be extracted from this DOCX file.', {
      statusCode: 422,
      code: 'EMPTY_DOCUMENT',
    });
  }
  return {
    title: baseTitle,
    sourceType: 'docx',
    extractedText: text,
    wordCount: countWords(text),
  };
}

function extractLegacyBinaryText(buffer: Buffer): string {
  // Best-effort extraction of printable ASCII/UTF-16LE runs from legacy .doc/.ppt binary containers
  const utf16Runs = buffer
    .toString('utf16le')
    .match(/[\w\s.,;:?!'"()\-/%+=]{12,}/g);
  const asciiRuns = buffer
    .toString('latin1')
    .match(/[A-Za-z0-9 .,;:?!'"()\-/%+=]{18,}/g);

  const combined = [...(utf16Runs || []), ...(asciiRuns || [])]
    .map((s) => s.trim())
    .filter((s) => /[a-zA-Z]{3,}/.test(s) && !/Microsoft|Word\.Document|PowerPoint|Root Entry/i.test(s));

  const unique = Array.from(new Set(combined));
  return cleanText(unique.join('\n'));
}

async function extractPptx(buffer: Buffer, baseTitle: string): Promise<ExtractionResult> {
  const zip = await JSZip.loadAsync(buffer);
  const normalizedMap = new Map<string, JSZip.JSZipObject>();
  for (const [key, entry] of Object.entries(zip.files)) {
    normalizedMap.set(key.replace(/\\/g, '/'), entry);
  }

  const slideFiles = Array.from(normalizedMap.keys())
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const numB = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return numA - numB;
    })
    .slice(0, 300);

  if (slideFiles.length === 0) {
    throw new AppError('No slides were found inside this PPTX archive.', {
      statusCode: 422,
      code: 'EMPTY_PRESENTATION',
    });
  }

  const slideTexts: string[] = [];

  for (const slidePath of slideFiles) {
    const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] || '?';
    const xml = await normalizedMap.get(slidePath)!.async('string');
    const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
      decodeXmlEntities(m[1]).trim()
    );

    const lines = matches.filter(Boolean);

    // Also inspect speaker notes if present
    const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    let notesText = '';
    const notesEntry = normalizedMap.get(notesPath);
    if (notesEntry) {
      const notesXml = await notesEntry.async('string');
      const noteMatches = Array.from(notesXml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g))
        .map((m) => decodeXmlEntities(m[1]).trim())
        .filter((t) => t && t !== slideNum);
      if (noteMatches.length > 0) {
        notesText = `\nSpeaker Notes: ${noteMatches.join(' ')}`;
      }
    }

    if (lines.length > 0 || notesText) {
      slideTexts.push(`[Slide ${slideNum}]\n${lines.join('\n')}${notesText}`);
    }
  }

  const extractedText = cleanText(slideTexts.join('\n\n'));
  if (!extractedText) {
    throw new AppError(
      'This PPTX presentation appears to contain only images or diagrams without selectable text.',
      { statusCode: 422, code: 'EMPTY_PRESENTATION' }
    );
  }

  return {
    title: baseTitle,
    sourceType: 'pptx',
    extractedText,
    wordCount: countWords(extractedText),
    slideCount: slideFiles.length,
  };
}

export function hasValidImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (!buffer || buffer.length < 12) return false;
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function hasPdfSignature(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function hasZipSignature(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  const sig = buffer.subarray(0, 4);
  return (
    sig[0] === 0x50 &&
    sig[1] === 0x4b &&
    ((sig[2] === 0x03 && sig[3] === 0x04) || (sig[2] === 0x05 && sig[3] === 0x06))
  );
}

export async function extractFromUploadedFile(
  file: Express.Multer.File
): Promise<ExtractionResult> {
  if (!file.buffer || file.buffer.length === 0) {
    throw new AppError('The uploaded file is empty.', {
      statusCode: 400,
      code: 'EMPTY_DOCUMENT',
    });
  }

  const ext = path.extname(file.originalname).toLowerCase();
  const baseTitle = path.basename(file.originalname, ext).replace(/[_-]+/g, ' ').trim() || 'Uploaded Material';

  switch (ext) {
    case '.pdf':
      if (!hasPdfSignature(file.buffer)) {
        throw new AppError('Invalid PDF file signature. Please upload a valid PDF document.', {
          statusCode: 400,
          code: 'INVALID_FILE_SIGNATURE',
        });
      }
      return extractPdf(file.buffer, baseTitle);
    case '.docx':
      if (!hasZipSignature(file.buffer)) {
        throw new AppError('Invalid DOCX archive signature. Please upload a valid .docx file.', {
          statusCode: 400,
          code: 'INVALID_FILE_SIGNATURE',
        });
      }
      return extractDocx(file.buffer, baseTitle);
    case '.doc': {
      const text = extractLegacyBinaryText(file.buffer);
      if (countWords(text) < 20) {
        throw new AppError(
          'Legacy binary .doc files have limited text support. Please save as .docx or .pdf, or paste the document text directly.',
          { statusCode: 422, code: 'LEGACY_FORMAT_UNSUPPORTED' }
        );
      }
      return {
        title: baseTitle,
        sourceType: 'doc',
        extractedText: text,
        wordCount: countWords(text),
        warning: 'Extracted via legacy .doc fallback parser. For highest fidelity, .docx or .pdf is recommended.',
      };
    }
    case '.pptx':
      if (!hasZipSignature(file.buffer)) {
        throw new AppError('Invalid PPTX archive signature. Please upload a valid .pptx file.', {
          statusCode: 400,
          code: 'INVALID_FILE_SIGNATURE',
        });
      }
      return extractPptx(file.buffer, baseTitle);
    case '.ppt': {
      const text = extractLegacyBinaryText(file.buffer);
      if (countWords(text) < 20) {
        throw new AppError(
          'Legacy binary .ppt files cannot be reliably parsed without conversion. Please export as .pptx or .pdf, or paste slide text.',
          { statusCode: 422, code: 'LEGACY_FORMAT_UNSUPPORTED' }
        );
      }
      return {
        title: baseTitle,
        sourceType: 'ppt',
        extractedText: text,
        wordCount: countWords(text),
        warning: 'Extracted via legacy .ppt fallback parser. Exporting to .pptx or .pdf is recommended.',
      };
    }
    case '.txt':
    case '.md': {
      const text = cleanText(file.buffer.toString('utf-8'));
      if (!text) {
        throw new AppError('The uploaded text file is empty.', {
          statusCode: 422,
          code: 'EMPTY_DOCUMENT',
        });
      }
      return {
        title: baseTitle,
        sourceType: 'txt',
        extractedText: text,
        wordCount: countWords(text),
      };
    }
    default:
      throw new AppError(
        `Unsupported file extension "${ext}". Supported types: PDF, PPT, PPTX, DOC, DOCX, TXT.`,
        { statusCode: 400, code: 'UNSUPPORTED_FILE_TYPE' }
      );
  }
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    const allowedYouTubeHosts = new Set([
      'youtube.com',
      'www.youtube.com',
      'm.youtube.com',
      'music.youtube.com',
    ]);
    if (allowedYouTubeHosts.has(host)) {
      const v = parsed.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (idx !== -1 && parts[idx + 1] && /^[A-Za-z0-9_-]{6,20}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export async function extractYouTubeTranscript(url: string): Promise<ExtractionResult> {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) {
    throw new AppError('Invalid YouTube URL. Please provide a valid youtube.com or youtu.be link.', {
      statusCode: 400,
      code: 'INVALID_YOUTUBE_URL',
    });
  }

  let videoTitle = `YouTube Lecture (${videoId})`;
  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&format=json`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (oembedRes.ok) {
      const data = (await oembedRes.json()) as { title?: string };
      if (data.title) videoTitle = data.title;
    }
  } catch {
    // Non-fatal metadata fetch failure
  }

  try {
    const items = await YoutubeTranscript.fetchTranscript(videoId);
    if (!items || items.length === 0) {
      throw new AppError(
        'Captions or transcripts are unavailable for this YouTube video. Please paste the video transcript manually below to study with AI.',
        { statusCode: 422, code: 'TRANSCRIPT_UNAVAILABLE' }
      );
    }

    // Group transcript segments into readable 45-second timestamp blocks
    const blocks: string[] = [];
    let currentBucketStart = 0;
    let bucketLines: string[] = [];

    for (const item of items) {
      const offsetSec = item.offset > 1000 ? item.offset / 1000 : item.offset;
      if (offsetSec - currentBucketStart >= 45 && bucketLines.length > 0) {
        blocks.push(`[Timestamp ${formatTimestamp(currentBucketStart)}]\n${bucketLines.join(' ')}`);
        currentBucketStart = offsetSec;
        bucketLines = [];
      }
      const text = decodeXmlEntities(item.text).replace(/\s+/g, ' ').trim();
      if (text) bucketLines.push(text);
    }

    if (bucketLines.length > 0) {
      blocks.push(`[Timestamp ${formatTimestamp(currentBucketStart)}]\n${bucketLines.join(' ')}`);
    }

    const extractedText = cleanText(blocks.join('\n\n'));
    if (!extractedText) {
      throw new AppError(
        'Captions were empty for this YouTube video. Please paste the transcript manually.',
        { statusCode: 422, code: 'TRANSCRIPT_UNAVAILABLE' }
      );
    }

    return {
      title: videoTitle,
      sourceType: 'youtube',
      extractedText,
      wordCount: countWords(extractedText),
      metadata: {
        videoId,
        url,
        segmentCount: items.length,
      },
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      'Unable to retrieve captions for this YouTube video (captions may be disabled or region-restricted). Use the transcript paste fallback to continue.',
      { statusCode: 422, code: 'TRANSCRIPT_UNAVAILABLE', retryable: true }
    );
  }
}
