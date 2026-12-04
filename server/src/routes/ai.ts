import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import {
  analyzePerformance,
  analyzePreviousPapers,
  evaluateStudentAnswer,
  generateBuddyReply,
  generateFlashcards,
  generateMindMap,
  generateMockExam,
  generateQuiz,
  generateRevisionSheet,
  generateSmartNotes,
  generateStudyPlan,
  generateTutorResponse,
  regenerateNoteSection,
} from '../services/gemini.js';

const router = Router();
router.use(aiRateLimiter);

const MaterialInput = {
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(20, 'Material content is too short for AI generation.').max(config.maxTextLength),
};

router.post('/notes', async (req, res, next) => {
  try {
    const body = z
      .object({
        ...MaterialInput,
        mode: z.enum(['quick', 'detailed', 'beginner', 'exam', 'last-minute']).default('detailed'),
      })
      .parse(req.body);

    const data = await generateSmartNotes(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/notes/regenerate-section', async (req, res, next) => {
  try {
    const body = z
      .object({
        ...MaterialInput,
        sectionKey: z.string().min(1),
        currentValue: z.unknown(),
        instruction: z.string().max(400).optional(),
      })
      .parse(req.body);

    const data = await regenerateNoteSection({
      ...body,
      currentValue: body.currentValue ?? '',
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/flashcards', async (req, res, next) => {
  try {
    const body = z
      .object({
        ...MaterialInput,
        count: z.number().int().min(4).max(25).default(12),
      })
      .parse(req.body);

    const data = await generateFlashcards(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/quiz', async (req, res, next) => {
  try {
    const body = z
      .object({
        ...MaterialInput,
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
        count: z.number().int().min(3).max(25).default(8),
        topic: z.string().max(120).optional(),
        questionType: z.enum(['mcq', 'conceptual', 'application', 'mixed']).default('mixed'),
      })
      .parse(req.body);

    const data = await generateQuiz(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/tutor', async (req, res, next) => {
  try {
    const body = z
      .object({
        ...MaterialInput,
        message: z.string().trim().min(1).max(2000),
        history: z
          .array(
            z.object({
              role: z.enum(['user', 'assistant']),
              content: z.string().max(4000),
            })
          )
          .max(20)
          .default([]),
        language: z.enum(['en', 'hi', 'mr']).default('en'),
        mode: z
          .enum(['standard', 'beginner', 'examples', 'summarize', 'practice', 'formula'])
          .default('standard'),
      })
      .parse(req.body);

    const data = await generateTutorResponse(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/mindmap', async (req, res, next) => {
  try {
    const body = z.object(MaterialInput).parse(req.body);
    const data = await generateMindMap(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/revision', async (req, res, next) => {
  try {
    const body = z.object(MaterialInput).parse(req.body);
    const data = await generateRevisionSheet(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/exam', async (req, res, next) => {
  try {
    const body = z
      .object({
        ...MaterialInput,
        questionCount: z.number().int().min(5).max(30).default(15),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
      })
      .parse(req.body);

    const data = await generateMockExam(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/planner', async (req, res, next) => {
  try {
    const body = z
      .object({
        subjects: z
          .array(
            z.object({
              name: z.string().trim().min(1),
              chapters: z.array(z.string().trim().min(1)).min(1),
              difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
            })
          )
          .min(1),
        examDate: z.string().min(4),
        dailyHours: z.number().min(0.5).max(16),
        goalNote: z.string().max(500).optional(),
      })
      .parse(req.body);

    const data = await generateStudyPlan(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/analytics', async (req, res, next) => {
  try {
    const body = z
      .object({
        attempts: z
          .array(
            z.object({
              title: z.string(),
              scorePercent: z.number(),
              topicBreakdown: z.array(
                z.object({
                  topic: z.string(),
                  correct: z.number(),
                  total: z.number(),
                })
              ),
              missedQuestions: z.array(z.string()).max(20),
            })
          )
          .min(1),
      })
      .parse(req.body);

    const data = await analyzePerformance(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/paper-analyzer', async (req, res, next) => {
  try {
    const body = z
      .object({
        examTitle: z.string().trim().min(1).max(160),
        papersText: z.string().trim().min(40, 'Please provide question paper text (minimum 40 characters).').max(config.maxTextLength),
        syllabusText: z.string().max(config.maxTextLength).optional(),
        practiceCount: z.number().int().min(4).max(15).default(8),
      })
      .parse(req.body);

    const data = await analyzePreviousPapers(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/evaluate-answer', async (req, res, next) => {
  try {
    const body = z
      .object({
        materialTitle: z.string().trim().min(1).max(200),
        materialContent: z.string().trim().min(20).max(config.maxTextLength),
        question: z.string().trim().min(5).max(1000),
        studentAnswer: z.string().trim().min(10, 'Please write at least 10 characters in your answer.').max(15000),
        maxMarks: z.number().int().min(2).max(50).default(10),
      })
      .parse(req.body);

    const data = await evaluateStudentAnswer(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/buddy', async (req, res, next) => {
  try {
    const body = z
      .object({
        message: z.string().trim().min(1).max(1200),
        materialTitle: z.string().max(200).optional(),
        materialContent: z.string().max(config.maxTextLength).optional(),
        history: z
          .array(
            z.object({
              role: z.enum(['user', 'assistant']),
              content: z.string().max(2000),
            })
          )
          .max(12)
          .default([]),
      })
      .parse(req.body);

    const data = await generateBuddyReply(body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
