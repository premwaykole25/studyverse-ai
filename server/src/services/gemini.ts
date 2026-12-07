import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { getGeminiApiKey, getGeminiModelCandidates } from '../config.js';
import { AppError } from '../middleware/errorHandler.js';
import { buildContextWindow, retrieveRelevantChunks } from '../utils/chunker.js';
import { redactSecrets } from '../utils/redact.js';

function getClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new AppError(
      'Administrator configuration required: GEMINI_API_KEY is not configured on the backend server. Add GEMINI_API_KEY to your server .env file and restart the server.',
      { statusCode: 503, code: 'MISSING_API_KEY', retryable: false }
    );
  }
  return new GoogleGenAI({ apiKey });
}

function parseJsonSafe(rawText: string): unknown {
  const trimmed = rawText.trim();
  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(stripped);
  } catch {
    // Attempt extracting outermost JSON object or array
    const objStart = stripped.indexOf('{');
    const objEnd = stripped.lastIndexOf('}');
    if (objStart !== -1 && objEnd > objStart) {
      return JSON.parse(stripped.slice(objStart, objEnd + 1));
    }
    throw new Error('Malformed JSON output');
  }
}

function extractReadableErrorMessage(raw: string): string {
  const safeMsg = redactSecrets(raw).trim();
  const jsonStart = safeMsg.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(safeMsg.slice(jsonStart)) as {
        error?: { message?: unknown };
        message?: unknown;
      };
      const nestedMsg = parsed?.error?.message ?? parsed?.message;
      if (typeof nestedMsg === 'string' && nestedMsg.trim()) {
        return redactSecrets(nestedMsg.trim());
      }
    } catch {
      // Fall back to sanitized raw string
    }
  }
  return safeMsg.replace(/^got status:\s*\d+\s*\.?\s*/i, '').trim() || 'AI service error.';
}

function isModelFailoverError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /503|UNAVAILABLE|high demand|overloaded|model.*not found|not_found|404/i.test(msg);
}

function mapGeminiError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const rawMessage = err instanceof Error ? err.message : 'AI service error';
  const safeMsg = redactSecrets(rawMessage);

  if (/401|403|api_key_invalid|permission_denied|unauthenticated/i.test(safeMsg)) {
    return new AppError(
      'Administrator configuration error: The configured server GEMINI_API_KEY was rejected by Google Gemini.',
      { statusCode: 503, code: 'INVALID_SERVER_API_KEY', retryable: false }
    );
  }
  if (/429|quota|rate limit|resource_exhausted/i.test(safeMsg)) {
    return new AppError('Gemini API rate limit or quota reached. Please wait a moment and retry.', {
      statusCode: 429,
      code: 'AI_RATE_LIMIT',
      retryable: true,
    });
  }
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(safeMsg)) {
    return new AppError(
      'Gemini AI is temporarily busy due to high demand across backup models. Please wait a moment and click Retry.',
      {
        statusCode: 503,
        code: 'AI_SERVICE_BUSY',
        retryable: true,
      }
    );
  }
  if (/network|fetch|enotfound|econnrefused|timeout/i.test(safeMsg)) {
    return new AppError('Network error while contacting Gemini AI service. Please try again.', {
      statusCode: 503,
      code: 'AI_NETWORK_ERROR',
      retryable: true,
    });
  }

  return new AppError(`AI generation failed: ${extractReadableErrorMessage(safeMsg)}`, {
    statusCode: 502,
    code: 'AI_GENERATION_FAILED',
    retryable: true,
  });
}

async function runWithModelFallback<T>(
  operation: (model: string) => Promise<T>,
  busyMessage = 'AI service is temporarily busy. Please retry.'
): Promise<T> {
  const models = getGeminiModelCandidates();
  let lastErr: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const attemptsForModel = i === 0 ? 2 : 1;

    for (let attempt = 1; attempt <= attemptsForModel; attempt++) {
      try {
        return await operation(model);
      } catch (err) {
        lastErr = err;
        if (!isModelFailoverError(err)) {
          throw mapGeminiError(err);
        }
        const hasMoreAttempts = attempt < attemptsForModel || i < models.length - 1;
        if (hasMoreAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
        }
      }
    }
  }

  if (lastErr) {
    throw mapGeminiError(lastErr);
  }

  throw new AppError(busyMessage, {
    statusCode: 503,
    code: 'AI_SERVICE_BUSY',
    retryable: true,
  });
}

async function generateStructured<T>(options: {
  systemInstruction: string;
  prompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
}): Promise<T> {
  const ai = getClient();

  return runWithModelFallback(async (model) => {
    const response = await ai.models.generateContent({
      model,
      contents: options.prompt,
      config: {
        systemInstruction: options.systemInstruction,
        responseMimeType: 'application/json',
        temperature: options.temperature ?? 0.3,
      },
    });

    const text = response.text;
    if (!text) {
      throw new AppError('AI returned an empty response. Please retry.', {
        statusCode: 502,
        code: 'EMPTY_AI_RESPONSE',
        retryable: true,
      });
    }

    let parsed: unknown;
    try {
      parsed = parseJsonSafe(text);
    } catch {
      throw new AppError('AI returned malformed structured output. Please retry.', {
        statusCode: 502,
        code: 'INVALID_AI_RESPONSE',
        retryable: true,
      });
    }

    const validated = options.schema.safeParse(parsed);
    if (!validated.success) {
      throw new AppError('AI response failed schema validation. Please retry.', {
        statusCode: 502,
        code: 'INVALID_AI_SCHEMA',
        retryable: true,
        details: validated.error.errors.slice(0, 4),
      });
    }

    return validated.data;
  });
}

// ---------- Zod Schemas ----------

export const SmartNotesSchema = z.object({
  chapterTitle: z.string().min(1),
  introduction: z.string().min(1),
  topics: z
    .array(
      z.object({
        title: z.string().min(1),
        explanation: z.string().min(1),
        keyTakeaway: z.string().optional().default(''),
      })
    )
    .min(1),
  definitions: z
    .array(
      z.object({
        term: z.string().min(1),
        definition: z.string().min(1),
      })
    )
    .default([]),
  keyPoints: z.array(z.string()).default([]),
  examples: z
    .array(
      z.object({
        title: z.string().min(1),
        detail: z.string().min(1),
      })
    )
    .default([]),
  advantagesDisadvantages: z
    .object({
      advantages: z.array(z.string()).default([]),
      disadvantages: z.array(z.string()).default([]),
    })
    .default({ advantages: [], disadvantages: [] }),
  formulas: z
    .array(
      z.object({
        name: z.string().min(1),
        expression: z.string().min(1),
        meaning: z.string().default(''),
      })
    )
    .default([]),
  summary: z.string().min(1),
  examQuestions: z
    .array(
      z.object({
        question: z.string().min(1),
        marks: z.string().default('5 marks'),
        answerOutline: z.string().min(1),
      })
    )
    .default([]),
});

export type SmartNotesOutput = z.infer<typeof SmartNotesSchema>;

const FlashcardsSchema = z.object({
  cards: z
    .array(
      z.object({
        front: z.string().min(1),
        back: z.string().min(1),
        topic: z.string().default('General'),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
        sourceRef: z.string().default('Study Material'),
      })
    )
    .min(1),
});

const QuizSchema = z.object({
  title: z.string().min(1),
  questions: z
    .array(
      z.object({
        question: z.string().min(1),
        options: z.array(z.string().min(1)).length(4),
        correctIndex: z.number().int().min(0).max(3),
        explanation: z.string().min(1),
        wrongOptionNotes: z.string().default(''),
        topic: z.string().default('General'),
        sourceRef: z.string().default('Study Material'),
      })
    )
    .min(1),
});

const TutorSchema = z.object({
  answer: z.string().min(1),
  foundInMaterial: z.boolean(),
  citations: z.array(z.string()).default([]),
  followUpSuggestions: z.array(z.string()).max(4).default([]),
});

const MindMapNodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().default(''),
  category: z.enum(['core', 'concept', 'definition', 'formula', 'example']).default('concept'),
});

const MindMapSchema = z.object({
  centralTopic: z.string().min(1),
  summary: z.string().default(''),
  branches: z
    .array(
      MindMapNodeSchema.extend({
        children: z
          .array(
            MindMapNodeSchema.extend({
              children: z.array(MindMapNodeSchema).default([]),
            })
          )
          .default([]),
      })
    )
    .min(2),
});

const RevisionSheetSchema = z.object({
  title: z.string().min(1),
  definitions: z.array(z.object({ term: z.string(), definition: z.string() })).default([]),
  formulas: z.array(z.object({ name: z.string(), formula: z.string(), note: z.string().default('') })).default([]),
  keyFacts: z.array(z.string()).default([]),
  mainConcepts: z.array(z.object({ concept: z.string(), summary: z.string() })).default([]),
  differences: z
    .array(
      z.object({
        aspect: z.string(),
        itemAName: z.string(),
        itemA: z.string(),
        itemBName: z.string(),
        itemB: z.string(),
      })
    )
    .default([]),
  quickExamples: z.array(z.object({ title: z.string(), example: z.string() })).default([]),
  frequentlyTested: z.array(z.object({ topic: z.string(), tip: z.string() })).default([]),
});

const StudyPlanSchema = z.object({
  planTitle: z.string().min(1),
  strategySummary: z.string().min(1),
  dailySchedule: z
    .array(
      z.object({
        dayNumber: z.number().int().min(1),
        dateLabel: z.string().min(1),
        focusTheme: z.string().min(1),
        tasks: z
          .array(
            z.object({
              id: z.string().min(1),
              subject: z.string().min(1),
              chapter: z.string().min(1),
              taskType: z.enum(['study', 'practice', 'revision', 'mock-test']).default('study'),
              durationMinutes: z.number().int().min(10),
              priority: z.enum(['high', 'medium', 'low']).default('medium'),
              description: z.string().min(1),
            })
          )
          .min(1),
      })
    )
    .min(1),
});

const AnalyticsInsightSchema = z.object({
  overallAssessment: z.string().min(1),
  strongTopics: z.array(z.string()).default([]),
  weakTopics: z.array(z.string()).default([]),
  repeatedMistakes: z.array(z.string()).default([]),
  recommendations: z
    .array(
      z.object({
        title: z.string().min(1),
        actionType: z.enum(['notes', 'flashcards', 'quiz', 'tutor', 'revision']),
        reason: z.string().min(1),
      })
    )
    .min(1),
});

// ---------- Public Service Methods ----------

export async function generateSmartNotes(params: {
  title: string;
  content: string;
  mode: 'quick' | 'detailed' | 'beginner' | 'exam' | 'last-minute';
}) {
  const modeDescriptions: Record<typeof params.mode, string> = {
    quick: 'Concise high-signal bullet points and crisp summaries for fast reading.',
    detailed: 'Thorough, textbook-grade explanations covering every nuance, mechanism, and example.',
    beginner: 'Crystal-clear intuitive explanations using simple everyday English and analogies for first-time learners.',
    exam: 'Scoring-focused notes emphasizing definitions, derivations/formulas, comparisons, and likely exam questions.',
    'last-minute': 'Ultra-compact cram sheet prioritizing must-remember keywords, formulas, and trap alerts.',
  };

  const context = buildContextWindow(params.content);

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI, an elite academic curriculum designer. Generate accurate, structured study notes strictly grounded in the provided study material. Do not invent facts outside the material.',
    prompt: `Generate structured study notes in "${params.mode}" mode (${modeDescriptions[params.mode]}) for the material titled "${params.title}".

Return a JSON object matching this exact structure:
{
  "chapterTitle": "string",
  "introduction": "string",
  "topics": [{ "title": "string", "explanation": "string", "keyTakeaway": "string" }],
  "definitions": [{ "term": "string", "definition": "string" }],
  "keyPoints": ["string"],
  "examples": [{ "title": "string", "detail": "string" }],
  "advantagesDisadvantages": { "advantages": ["string"], "disadvantages": ["string"] },
  "formulas": [{ "name": "string", "expression": "string", "meaning": "string" }],
  "summary": "string",
  "examQuestions": [{ "question": "string", "marks": "string", "answerOutline": "string" }]
}

If the source material has no mathematical formulas, return an empty array for "formulas". If advantages/disadvantages do not apply, include key strengths/limitations or empty arrays.

STUDY MATERIAL:
${context}`,
    schema: SmartNotesSchema,
    temperature: 0.25,
  });
}

export async function regenerateNoteSection(params: {
  title: string;
  content: string;
  sectionKey: string;
  currentValue: unknown;
  instruction?: string;
}) {
  const SectionOutputSchema = z.object({
    updatedSection: z.unknown(),
  });

  const context = buildContextWindow(params.content, 24000);

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI. Regenerate ONLY the requested section of the study notes, preserving the exact JSON shape of that section and grounding strictly in the source material.',
    prompt: `Material Title: "${params.title}"
Section to regenerate: "${params.sectionKey}"
User instruction: ${params.instruction || 'Make this section clearer, deeper, and more exam-helpful while staying strictly faithful to the source material.'}

Current JSON shape of this section (preserve this exact schema/type):
${JSON.stringify(params.currentValue, null, 2)}

Return JSON: { "updatedSection": <same type/schema as currentValue> }

STUDY MATERIAL:
${context}`,
    schema: SectionOutputSchema,
    temperature: 0.35,
  });
}

export async function generateFlashcards(params: {
  title: string;
  content: string;
  count: number;
}) {
  const context = buildContextWindow(params.content);
  const clampedCount = Math.min(Math.max(params.count, 4), 25);

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI. Create active-recall flashcards strictly from the provided material. Questions must be specific and answers concise yet complete.',
    prompt: `Generate ${clampedCount} high-quality active-recall flashcards from "${params.title}".

Return JSON:
{
  "cards": [
    {
      "front": "Clear question or prompt",
      "back": "Accurate concise answer from the material",
      "topic": "Subtopic name",
      "difficulty": "easy" | "medium" | "hard",
      "sourceRef": "Section/Slide/Page reference if visible, else topic name"
    }
  ]
}

STUDY MATERIAL:
${context}`,
    schema: FlashcardsSchema,
    temperature: 0.3,
  });
}

export async function generateQuiz(params: {
  title: string;
  content: string;
  difficulty: 'easy' | 'medium' | 'hard';
  count: number;
  topic?: string;
  questionType: 'mcq' | 'conceptual' | 'application' | 'mixed';
}) {
  const context = buildContextWindow(params.content);
  const clampedCount = Math.min(Math.max(params.count, 3), 25);

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI, an academic assessment architect. Create rigorous multiple-choice questions strictly grounded in the provided study material. Ensure exactly 4 distinct plausible options per question and a clear explanation.',
    prompt: `Generate a ${params.difficulty} difficulty quiz with ${clampedCount} questions for "${params.title}".
Question focus/type: ${params.questionType}.
${params.topic ? `Specific topic filter: ${params.topic}` : 'Cover key topics across the material.'}

Return JSON:
{
  "title": "Quiz title",
  "questions": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Why the correct option is right based on the material",
      "wrongOptionNotes": "Brief explanation of why common distractors are incorrect",
      "topic": "Specific topic name",
      "sourceRef": "Section/Slide/Page reference"
    }
  ]
}

STUDY MATERIAL:
${context}`,
    schema: QuizSchema,
    temperature: 0.3,
  });
}

export async function generateTutorResponse(params: {
  title: string;
  content: string;
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  language: 'en' | 'hi' | 'mr';
  mode: 'standard' | 'beginner' | 'examples' | 'summarize' | 'practice' | 'formula';
}) {
  const chunks = retrieveRelevantChunks(params.content, params.message, 6);
  const formattedChunks = chunks
    .map((c) => `--- SOURCE [${c.label}] ---\n${c.text}`)
    .join('\n\n');

  const languageNames = {
    en: 'English',
    hi: 'Hindi (Devanagari script, clear academic Hindi with standard technical terms)',
    mr: 'Marathi (Devanagari script, clear academic Marathi with standard technical terms)',
  };

  const modePrompt: Record<typeof params.mode, string> = {
    standard: 'Answer clearly and directly using the retrieved study material.',
    beginner: 'Explain like teaching a complete beginner in simple everyday words with an intuitive analogy.',
    examples: 'Provide concrete worked examples grounded in the material.',
    summarize: 'Give a crisp structured summary of the requested topic from the material.',
    practice: 'Explain briefly and include 2 practice check questions with hidden/collapsible-style answers.',
    formula: 'Break down any relevant formulas or steps line by line, explaining each variable and unit.',
  };

  const recentHistory = params.history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'Student' : 'Tutor'}: ${h.content}`)
    .join('\n');

  return generateStructured({
    systemInstruction: `You are StudyVerse AI Tutor.
CRITICAL GROUNDING RULES:
1. Prioritize and ground your answer ONLY in the provided SOURCE chunks from "${params.title}".
2. Cite the relevant SOURCE labels (e.g., "Page 3", "Slide 2", "Section 1") in the "citations" array.
3. If the student asks about something NOT present in the provided SOURCE chunks, set "foundInMaterial": false and clearly state in your answer that this topic is not covered in the uploaded material—do NOT invent or hallucinate facts as coming from the document.
4. Respond in ${languageNames[params.language]}.`,
    prompt: `Tutoring Style: ${modePrompt[params.mode]}

RECENT CONVERSATION:
${recentHistory || 'None'}

STUDENT QUESTION:
${params.message}

RETRIEVED DOCUMENT CHUNKS:
${formattedChunks}

Return JSON:
{
  "answer": "Markdown-formatted tutor response in ${languageNames[params.language]}",
  "foundInMaterial": true,
  "citations": ["Section/Page/Slide labels used"],
  "followUpSuggestions": ["Short suggested follow-up question 1", "Short suggested follow-up question 2"]
}`,
    schema: TutorSchema,
    temperature: 0.2,
  });
}

export async function generateMindMap(params: { title: string; content: string }) {
  const context = buildContextWindow(params.content, 36000);

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI. Convert study material into a clean hierarchical mind map JSON structure suitable for interactive graph visualization.',
    prompt: `Create a structured hierarchical mind map for "${params.title}".
Include 4 to 6 main branches, each with 2 to 4 subtopics, and optionally 1 to 2 leaf nodes where helpful. Keep node labels concise (2-6 words) and put richer detail in "description".

Return JSON:
{
  "centralTopic": "Main chapter or concept name",
  "summary": "1-2 sentence overview",
  "branches": [
    {
      "id": "b1",
      "label": "Branch Title",
      "description": "Short explanation",
      "category": "concept",
      "children": [
        {
          "id": "b1-1",
          "label": "Subtopic",
          "description": "Short detail",
          "category": "definition" | "formula" | "example" | "concept",
          "children": [
            {
              "id": "b1-1-1",
              "label": "Detail node",
              "description": "Specific fact or formula",
              "category": "example"
            }
          ]
        }
      ]
    }
  ]
}

STUDY MATERIAL:
${context}`,
    schema: MindMapSchema,
    temperature: 0.25,
  });
}

export async function generateRevisionSheet(params: { title: string; content: string }) {
  const context = buildContextWindow(params.content);

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI. Build a high-yield one-click exam revision sheet strictly from the provided study material.',
    prompt: `Create a concise printable one-page exam revision sheet for "${params.title}".

Return JSON:
{
  "title": "Revision Sheet: ...",
  "definitions": [{ "term": "string", "definition": "string" }],
  "formulas": [{ "name": "string", "formula": "string", "note": "string" }],
  "keyFacts": ["string"],
  "mainConcepts": [{ "concept": "string", "summary": "string" }],
  "differences": [{ "aspect": "string", "itemAName": "string", "itemA": "string", "itemBName": "string", "itemB": "string" }],
  "quickExamples": [{ "title": "string", "example": "string" }],
  "frequentlyTested": [{ "topic": "string", "tip": "string" }]
}

STUDY MATERIAL:
${context}`,
    schema: RevisionSheetSchema,
    temperature: 0.25,
  });
}

export async function generateMockExam(params: {
  title: string;
  content: string;
  questionCount: number;
  difficulty: 'easy' | 'medium' | 'hard';
}) {
  const clamped = Math.min(Math.max(params.questionCount, 5), 30);
  return generateQuiz({
    title: `Mock Exam: ${params.title}`,
    content: params.content,
    difficulty: params.difficulty,
    count: clamped,
    questionType: 'mixed',
  });
}

export async function generateStudyPlan(params: {
  subjects: Array<{
    name: string;
    chapters: string[];
    difficulty: 'easy' | 'medium' | 'hard';
  }>;
  examDate: string;
  dailyHours: number;
  goalNote?: string;
}) {
  const today = new Date().toISOString().split('T')[0];

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI Academic Strategist. Create realistic, spaced-repetition study timetables tailored to exam deadlines, subject difficulty, and available daily hours.',
    prompt: `Today's date: ${today}
Target Exam Date: ${params.examDate}
Available study hours per day: ${params.dailyHours}
Additional note: ${params.goalNote || 'Balance concept learning, active recall flashcards, and mock revisions.'}

Subjects and Chapters:
${JSON.stringify(params.subjects, null, 2)}

Create a practical 7-to-14-day structured timetable (or up to the exam date if closer) prioritizing harder subjects and incorporating spaced-repetition revision and mock tests.

Return JSON:
{
  "planTitle": "Personalized Study Plan",
  "strategySummary": "2-3 sentence strategy explanation",
  "dailySchedule": [
    {
      "dayNumber": 1,
      "dateLabel": "Day 1 (YYYY-MM-DD)",
      "focusTheme": "Theme for the day",
      "tasks": [
        {
          "id": "task-1-1",
          "subject": "Subject name",
          "chapter": "Chapter name",
          "taskType": "study" | "practice" | "revision" | "mock-test",
          "durationMinutes": 45,
          "priority": "high" | "medium" | "low",
          "description": "Concrete actionable study instruction"
        }
      ]
    }
  ]
}`,
    schema: StudyPlanSchema,
    temperature: 0.3,
  });
}

export async function analyzePerformance(params: {
  attempts: Array<{
    title: string;
    scorePercent: number;
    topicBreakdown: Array<{ topic: string; correct: number; total: number }>;
    missedQuestions: string[];
  }>;
}) {
  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI Learning Diagnostician. Analyze ONLY the actual quiz/exam history provided. Identify concrete strengths, weak topics, repeated mistake patterns, and specific next actions.',
    prompt: `Analyze the student's actual quiz & exam history below and generate targeted recommendations:

${JSON.stringify(params.attempts, null, 2)}

Return JSON:
{
  "overallAssessment": "2-3 sentence honest assessment referencing actual scores and topics",
  "strongTopics": ["Topic names with high accuracy"],
  "weakTopics": ["Topic names needing practice"],
  "repeatedMistakes": ["Specific conceptual gaps observed in missed questions"],
  "recommendations": [
    {
      "title": "Actionable recommendation",
      "actionType": "notes" | "flashcards" | "quiz" | "tutor" | "revision",
      "reason": "Why this helps based on actual history"
    }
  ]
}`,
    schema: AnalyticsInsightSchema,
    temperature: 0.25,
  });
}

// ---------- New Features: Handwritten OCR, Paper Analyzer, Answer Evaluator, Diagram Explainer ----------

const HandwrittenOcrSchema = z.object({
  suggestedTitle: z.string().min(1),
  extractedText: z.string().min(1),
  confidence: z.enum(['high', 'medium', 'low']).default('medium'),
  structureSummary: z.string().default(''),
  illegibleParts: z.array(z.string()).default([]),
});

export async function extractHandwrittenNotes(params: {
  imageBuffer: Buffer;
  mimeType: string;
  titleHint?: string;
}) {
  const ai = getClient();
  const base64Data = params.imageBuffer.toString('base64');

  return runWithModelFallback(async (model) => {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: params.mimeType,
                data: base64Data,
              },
            },
            {
              text: `Perform high-accuracy OCR on this photograph of handwritten study notes.
${params.titleHint ? `Suggested title hint: "${params.titleHint}"` : ''}

Instructions:
1. Transcribe ALL legible handwritten text faithfully, preserving headings, bullet lists, numbered steps, and mathematical formulas.
2. Do NOT invent words that are not visible. Mark unclear words as "[illegible]" and list them in "illegibleParts".
3. Organize the transcribed content cleanly with clear paragraph breaks and markdown-style headings where headings appear in the notes.
4. Return strict JSON:
{
  "suggestedTitle": "Concise topic title inferred from the notes",
  "extractedText": "Full cleanly formatted transcription",
  "confidence": "high" | "medium" | "low",
  "structureSummary": "1 sentence describing what topics/diagrams/formulas were captured",
  "illegibleParts": ["Any unclear snippets or empty array"]
}`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        temperature: 0.15,
      },
    });

    const text = response.text;
    if (!text) {
      throw new AppError('OCR returned an empty response. Please retry.', {
        statusCode: 502,
        code: 'EMPTY_AI_RESPONSE',
        retryable: true,
      });
    }

    const parsed = parseJsonSafe(text);
    const validated = HandwrittenOcrSchema.safeParse(parsed);
    if (!validated.success) {
      throw new AppError('OCR output failed schema validation. Please retry.', {
        statusCode: 502,
        code: 'INVALID_AI_SCHEMA',
        retryable: true,
      });
    }
    return validated.data;
  }, 'OCR service is temporarily busy. Please retry.');
}

const PaperAnalysisSchema = z.object({
  examTitle: z.string().min(1),
  disclaimer: z.string().min(1),
  summary: z.string().min(1),
  recurringTopics: z
    .array(
      z.object({
        topic: z.string().min(1),
        frequencyCount: z.number().int().min(1),
        weightagePercent: z.number().min(0).max(100),
        questionTypes: z.array(z.string()).default([]),
        samplePattern: z.string().default(''),
      })
    )
    .min(1),
  examTrends: z.array(z.string()).default([]),
  practicePaper: z
    .array(
      z.object({
        number: z.number().int().min(1),
        question: z.string().min(1),
        marks: z.number().int().min(1),
        topic: z.string().min(1),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
        markingHint: z.string().min(1),
      })
    )
    .min(1),
});

export async function analyzePreviousPapers(params: {
  examTitle: string;
  papersText: string;
  syllabusText?: string;
  practiceCount: number;
}) {
  const papersContext = buildContextWindow(params.papersText, 30000);
  const syllabusContext = params.syllabusText
    ? buildContextWindow(params.syllabusText, 12000)
    : 'Not provided';
  const clampedCount = Math.min(Math.max(params.practiceCount, 4), 15);

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI Exam Pattern Analyst. Analyze ONLY the uploaded previous question papers and optional syllabus. Identify recurring topics and synthesize original practice questions inspired by those patterns. NEVER claim or imply that any question is guaranteed to appear on a future exam.',
    prompt: `Analyze the previous question paper(s) for "${params.examTitle}" and generate ${clampedCount} pattern-aligned practice questions.

Return JSON:
{
  "examTitle": "${params.examTitle}",
  "disclaimer": "Pattern analysis and practice questions are derived strictly from the uploaded historical papers and syllabus. No future exam questions are guaranteed.",
  "summary": "2-3 sentence overview of observed topic recurrence and mark distribution",
  "recurringTopics": [
    {
      "topic": "Topic name",
      "frequencyCount": 3,
      "weightagePercent": 25,
      "questionTypes": ["Short Answer", "Numerical", "Derivation"],
      "samplePattern": "How this topic typically gets asked in the uploaded papers"
    }
  ],
  "examTrends": ["Observed structural or difficulty pattern from the papers"],
  "practicePaper": [
    {
      "number": 1,
      "question": "Original practice question based on observed patterns",
      "marks": 5,
      "topic": "Topic name",
      "difficulty": "easy" | "medium" | "hard",
      "markingHint": "Key points expected in a full-marks answer"
    }
  ]
}

PREVIOUS QUESTION PAPER(S):
${papersContext}

SYLLABUS / STUDY MATERIAL:
${syllabusContext}`,
    schema: PaperAnalysisSchema,
    temperature: 0.25,
  });
}

const AnswerEvaluationSchema = z.object({
  marksAwarded: z.number().min(0),
  maxMarks: z.number().min(1),
  percentage: z.number().min(0).max(100),
  gradeBand: z.string().min(1),
  overallFeedback: z.string().min(1),
  rubric: z
    .array(
      z.object({
        criterion: z.string().min(1),
        score: z.number().min(0),
        maxScore: z.number().min(1),
        feedback: z.string().min(1),
      })
    )
    .min(3),
  strengths: z.array(z.string()).default([]),
  missingPoints: z.array(z.string()).default([]),
  structuralImprovements: z.array(z.string()).default([]),
  modelAnswer: z.string().min(1),
  citations: z.array(z.string()).default([]),
});

export async function evaluateStudentAnswer(params: {
  materialTitle: string;
  materialContent: string;
  question: string;
  studentAnswer: string;
  maxMarks: number;
}) {
  const chunks = retrieveRelevantChunks(
    params.materialContent,
    `${params.question} ${params.studentAnswer}`,
    6
  );
  const referenceContext = chunks
    .map((c) => `--- SOURCE [${c.label}] ---\n${c.text}`)
    .join('\n\n');

  return generateStructured({
    systemInstruction:
      'You are StudyVerse AI Academic Examiner. Grade the student answer strictly against the retrieved study material using a transparent marking rubric. Be fair, constructive, specific about missing points, and cite source sections.',
    prompt: `Material: "${params.materialTitle}"
Exam Question: "${params.question}"
Maximum Marks: ${params.maxMarks}

STUDENT ANSWER:
${params.studentAnswer}

REFERENCE STUDY MATERIAL CHUNKS:
${referenceContext}

Evaluate the student's answer out of ${params.maxMarks} marks across 4 rubric criteria (Concept Accuracy, Completeness & Key Points, Structure & Clarity, Examples / Formulas) whose maxScores sum to ${params.maxMarks}.

Return JSON:
{
  "marksAwarded": number,
  "maxMarks": ${params.maxMarks},
  "percentage": number (0-100),
  "gradeBand": "Excellent" | "Good" | "Satisfactory" | "Needs Improvement",
  "overallFeedback": "2-3 sentence constructive evaluation",
  "rubric": [
    { "criterion": "Concept Accuracy", "score": number, "maxScore": number, "feedback": "string" },
    { "criterion": "Completeness & Key Points", "score": number, "maxScore": number, "feedback": "string" },
    { "criterion": "Structure & Clarity", "score": number, "maxScore": number, "feedback": "string" },
    { "criterion": "Examples & Formulas", "score": number, "maxScore": number, "feedback": "string" }
  ],
  "strengths": ["Accurate points the student included"],
  "missingPoints": ["Important facts/definitions from the material that were missed"],
  "structuralImprovements": ["How to organize the answer better for full marks"],
  "modelAnswer": "Well-structured model answer grounded in the study material",
  "citations": ["Relevant source labels used"]
}`,
    schema: AnswerEvaluationSchema,
    temperature: 0.2,
  });
}

const BuddyReplySchema = z.object({
  reply: z.string().min(1),
  mood: z
    .enum(['happy', 'thinking', 'celebrating', 'reading', 'waving'])
    .default('happy'),
  tip: z.string().optional().default(''),
});

export async function generateBuddyReply(params: {
  message: string;
  materialTitle?: string;
  materialContent?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}) {
  const hasMaterial = Boolean(params.materialContent && params.materialContent.trim().length > 20);
  const retrieved = hasMaterial
    ? retrieveRelevantChunks(params.materialContent!, params.message, 4)
        .map((c) => `[${c.label}]\n${c.text}`)
        .join('\n\n')
    : '';

  const recentHistory = params.history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'Student' : 'Buddy'}: ${h.content}`)
    .join('\n');

  return generateStructured({
    systemInstruction:
      'You are Study Buddy, a warm, encouraging, concise AI study companion inside StudyVerse AI. Keep replies crisp (2-4 sentences), practical, and grounded in the student material when provided.',
    prompt: `${hasMaterial ? `Active Material: "${params.materialTitle}"\n\nRelevant Excerpts:\n${retrieved}` : 'No study material currently selected. Give helpful academic coaching or study-technique advice.'}

Recent Conversation:
${recentHistory || 'None'}

Student Message:
${params.message}

Return JSON:
{
  "reply": "Friendly, accurate, concise answer or encouragement (2-4 sentences)",
  "mood": "happy" | "thinking" | "celebrating" | "reading" | "waving",
  "tip": "Optional 1-sentence study next step"
}`,
    schema: BuddyReplySchema,
    temperature: 0.35,
  });
}
