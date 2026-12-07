import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../config.js';
import { AppError } from '../middleware/errorHandler.js';
import { uploadRateLimiter } from '../middleware/rateLimiter.js';
import {
  extractFromUploadedFile,
  extractYouTubeTranscript,
  hasValidImageSignature,
} from '../services/extractors.js';
import { extractHandwrittenNotes } from '../services/gemini.js';

const router = Router();
router.use(uploadRateLimiter);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxFileSizeBytes,
    files: 1,
  },
});

router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('No file provided. Please select a PDF, PPT, PPTX, DOC, DOCX, or TXT file.', {
        statusCode: 400,
        code: 'NO_FILE',
      });
    }

    const extracted = await extractFromUploadedFile(req.file);
    res.json({
      success: true,
      material: {
        ...extracted,
        fileName: req.file.originalname,
        fileSize: req.file.size,
      },
    });
  } catch (err) {
    next(err);
  }
});

const TextPasteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140),
  text: z
    .string()
    .trim()
    .min(30, 'Please enter at least 30 characters of study material.')
    .max(config.maxTextLength, `Text exceeds maximum length of ${config.maxTextLength} characters.`),
  sourceType: z.enum(['text', 'youtube']).optional().default('text'),
  youtubeUrl: z.string().url().optional(),
});

router.post('/text', async (req, res, next) => {
  try {
    const body = TextPasteSchema.parse(req.body);
    const wordCount = body.text.split(/\s+/).filter(Boolean).length;

    res.json({
      success: true,
      material: {
        title: body.title,
        sourceType: body.sourceType,
        extractedText: body.text,
        wordCount,
        ocrRequired: false,
        ...(body.youtubeUrl ? { metadata: { url: body.youtubeUrl, pastedFallback: true } } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

const YouTubeSchema = z.object({
  url: z.string().trim().url('Please provide a valid YouTube URL.'),
});

router.post('/youtube', async (req, res, next) => {
  try {
    const body = YouTubeSchema.parse(req.body);
    const extracted = await extractYouTubeTranscript(body.url);
    res.json({
      success: true,
      material: extracted,
    });
  } catch (err) {
    next(err);
  }
});

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

router.post('/ocr-image', upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('No image provided. Please upload a JPG, PNG, or WebP photo of handwritten notes.', {
        statusCode: 400,
        code: 'NO_IMAGE',
      });
    }

    if (!ALLOWED_IMAGE_MIMES.has(req.file.mimetype)) {
      throw new AppError('Unsupported image format. Please upload JPG, PNG, or WebP.', {
        statusCode: 400,
        code: 'UNSUPPORTED_IMAGE',
      });
    }

    if (!hasValidImageSignature(req.file.buffer, req.file.mimetype)) {
      throw new AppError('Image file content does not match its declared JPG, PNG, or WebP format.', {
        statusCode: 400,
        code: 'INVALID_FILE_SIGNATURE',
      });
    }

    const titleHint = typeof req.body?.titleHint === 'string' ? req.body.titleHint.trim() : undefined;
    const ocrResult = await extractHandwrittenNotes({
      imageBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
      titleHint,
    });

    const wordCount = ocrResult.extractedText.split(/\s+/).filter(Boolean).length;
    res.json({
      success: true,
      ocr: {
        title: titleHint || ocrResult.suggestedTitle,
        extractedText: ocrResult.extractedText,
        wordCount,
        confidence: ocrResult.confidence,
        structureSummary: ocrResult.structureSummary,
        illegibleParts: ocrResult.illegibleParts,
        fileName: req.file.originalname,
        fileSize: req.file.size,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
