import type {
  AnalyticsInsight,
  MindMapBranchNode,
  NotesMode,
  TutorLanguage,
  TutorMode,
} from '@/types/studyverse';

export class ApiClientError extends Error {
  code: string;
  status: number;
  retryable: boolean;

  constructor(message: string, options: { code?: string; status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.code = options.code ?? 'API_ERROR';
    this.status = options.status ?? 500;
    this.retryable = options.retryable ?? false;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
  } catch {
    throw new ApiClientError(
      'Cannot reach the StudyVerse backend server. Ensure the Node.js server is running.',
      { code: 'SERVER_UNREACHABLE', status: 0, retryable: true }
    );
  }

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const errObj = payload?.error;
    throw new ApiClientError(
      errObj?.message || `Request failed with status ${res.status}`,
      {
        code: errObj?.code || 'API_ERROR',
        status: res.status,
        retryable: Boolean(errObj?.retryable),
      }
    );
  }

  return payload as T;
}

export async function checkServerHealth(): Promise<{
  status: string;
  aiConfigured: boolean;
  model: string;
}> {
  return requestJson('/api/health', { method: 'GET' });
}

export function uploadMaterialFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{
  success: boolean;
  material: {
    title: string;
    sourceType: 'pdf' | 'pptx' | 'ppt' | 'docx' | 'doc' | 'txt';
    extractedText: string;
    wordCount: number;
    pageCount?: number;
    slideCount?: number;
    ocrRequired?: boolean;
    warning?: string;
    fileName: string;
    fileSize: number;
  };
}> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/materials/upload');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 85));
      }
    };

    xhr.onload = () => {
      if (onProgress) onProgress(100);
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed);
        } else {
          reject(
            new ApiClientError(parsed?.error?.message || 'File upload failed', {
              code: parsed?.error?.code || 'UPLOAD_FAILED',
              status: xhr.status,
              retryable: Boolean(parsed?.error?.retryable),
            })
          );
        }
      } catch {
        if (xhr.status === 413) {
          reject(
            new ApiClientError(
              'File exceeds the 4.5 MB upload limit on this host. Please compress the file or use Paste Text.',
              { code: 'PAYLOAD_TOO_LARGE', status: 413, retryable: false }
            )
          );
          return;
        }
        reject(
          new ApiClientError(
            xhr.status >= 500
              ? `Server error (${xhr.status}) while processing upload. Please retry in a moment.`
              : 'Invalid server response during upload.',
            { status: xhr.status, retryable: xhr.status >= 500 }
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new ApiClientError('Network error while uploading file to backend.', {
          code: 'NETWORK_ERROR',
          status: 0,
          retryable: true,
        })
      );
    };

    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
}

export async function submitPastedMaterial(payload: {
  title: string;
  text: string;
  sourceType?: 'text' | 'youtube';
  youtubeUrl?: string;
}) {
  return requestJson<{
    success: boolean;
    material: {
      title: string;
      sourceType: 'text' | 'youtube';
      extractedText: string;
      wordCount: number;
      ocrRequired?: boolean;
    };
  }>('/api/materials/text', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function importYouTubeMaterial(url: string) {
  return requestJson<{
    success: boolean;
    material: {
      title: string;
      sourceType: 'youtube';
      extractedText: string;
      wordCount: number;
    };
  }>('/api/materials/youtube', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

export async function generateNotesApi(payload: {
  title: string;
  content: string;
  mode: NotesMode;
}) {
  return requestJson<{
    success: boolean;
    data: {
      chapterTitle: string;
      introduction: string;
      topics: Array<{ title: string; explanation: string; keyTakeaway?: string }>;
      definitions: Array<{ term: string; definition: string }>;
      keyPoints: string[];
      examples: Array<{ title: string; detail: string }>;
      advantagesDisadvantages: { advantages: string[]; disadvantages: string[] };
      formulas: Array<{ name: string; expression: string; meaning: string }>;
      summary: string;
      examQuestions: Array<{ question: string; marks: string; answerOutline: string }>;
    };
  }>('/api/ai/notes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function regenerateNoteSectionApi(payload: {
  title: string;
  content: string;
  sectionKey: string;
  currentValue: unknown;
  instruction?: string;
}) {
  return requestJson<{
    success: boolean;
    data: { updatedSection: unknown };
  }>('/api/ai/notes/regenerate-section', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateFlashcardsApi(payload: {
  title: string;
  content: string;
  count: number;
}) {
  return requestJson<{
    success: boolean;
    data: {
      cards: Array<{
        front: string;
        back: string;
        topic: string;
        difficulty: 'easy' | 'medium' | 'hard';
        sourceRef: string;
      }>;
    };
  }>('/api/ai/flashcards', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateQuizApi(payload: {
  title: string;
  content: string;
  difficulty: 'easy' | 'medium' | 'hard';
  count: number;
  topic?: string;
  questionType: 'mcq' | 'conceptual' | 'application' | 'mixed';
}) {
  return requestJson<{
    success: boolean;
    data: {
      title: string;
      questions: Array<{
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
        wrongOptionNotes?: string;
        topic: string;
        sourceRef: string;
      }>;
    };
  }>('/api/ai/quiz', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendTutorMessageApi(payload: {
  title: string;
  content: string;
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  language: TutorLanguage;
  mode: TutorMode;
}) {
  return requestJson<{
    success: boolean;
    data: {
      answer: string;
      foundInMaterial: boolean;
      citations: string[];
      followUpSuggestions: string[];
    };
  }>('/api/ai/tutor', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateMindMapApi(payload: { title: string; content: string }) {
  return requestJson<{
    success: boolean;
    data: {
      centralTopic: string;
      summary: string;
      branches: MindMapBranchNode[];
    };
  }>('/api/ai/mindmap', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateRevisionSheetApi(payload: { title: string; content: string }) {
  return requestJson<{
    success: boolean;
    data: {
      title: string;
      definitions: Array<{ term: string; definition: string }>;
      formulas: Array<{ name: string; formula: string; note: string }>;
      keyFacts: string[];
      mainConcepts: Array<{ concept: string; summary: string }>;
      differences: Array<{
        aspect: string;
        itemAName: string;
        itemA: string;
        itemBName: string;
        itemB: string;
      }>;
      quickExamples: Array<{ title: string; example: string }>;
      frequentlyTested: Array<{ topic: string; tip: string }>;
    };
  }>('/api/ai/revision', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateMockExamApi(payload: {
  title: string;
  content: string;
  questionCount: number;
  difficulty: 'easy' | 'medium' | 'hard';
}) {
  return requestJson<{
    success: boolean;
    data: {
      title: string;
      questions: Array<{
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
        wrongOptionNotes?: string;
        topic: string;
        sourceRef: string;
      }>;
    };
  }>('/api/ai/exam', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateStudyPlanApi(payload: {
  subjects: Array<{
    name: string;
    chapters: string[];
    difficulty: 'easy' | 'medium' | 'hard';
  }>;
  examDate: string;
  dailyHours: number;
  goalNote?: string;
}) {
  return requestJson<{
    success: boolean;
    data: {
      planTitle: string;
      strategySummary: string;
      dailySchedule: Array<{
        dayNumber: number;
        dateLabel: string;
        focusTheme: string;
        tasks: Array<{
          id: string;
          subject: string;
          chapter: string;
          taskType: 'study' | 'practice' | 'revision' | 'mock-test';
          durationMinutes: number;
          priority: 'high' | 'medium' | 'low';
          description: string;
        }>;
      }>;
    };
  }>('/api/ai/planner', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function analyzePerformanceApi(payload: {
  attempts: Array<{
    title: string;
    scorePercent: number;
    topicBreakdown: Array<{ topic: string; correct: number; total: number }>;
    missedQuestions: string[];
  }>;
}) {
  return requestJson<{
    success: boolean;
    data: Omit<AnalyticsInsight, 'generatedAt'>;
  }>('/api/ai/analytics', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function scanHandwrittenImageApi(
  imageFile: File,
  titleHint?: string
): Promise<{
  success: boolean;
  ocr: {
    title: string;
    extractedText: string;
    wordCount: number;
    confidence: 'high' | 'medium' | 'low';
    structureSummary: string;
    illegibleParts: string[];
    fileName: string;
    fileSize: number;
  };
}> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/materials/ocr-image');
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed);
        } else {
          reject(
            new ApiClientError(parsed?.error?.message || 'OCR scan failed', {
              code: parsed?.error?.code || 'OCR_FAILED',
              status: xhr.status,
              retryable: Boolean(parsed?.error?.retryable),
            })
          );
        }
      } catch {
        if (xhr.status === 413) {
          reject(
            new ApiClientError(
              'Image exceeds the 4.5 MB upload limit on this host. Please resize/compress the photo and try again.',
              { code: 'PAYLOAD_TOO_LARGE', status: 413, retryable: false }
            )
          );
          return;
        }
        reject(
          new ApiClientError(
            xhr.status >= 500
              ? `Server error (${xhr.status}) during OCR scan. Please retry in a moment.`
              : 'Invalid server response during OCR scan.',
            { status: xhr.status, retryable: xhr.status >= 500 }
          )
        );
      }
    };
    xhr.onerror = () => {
      reject(
        new ApiClientError('Network error while scanning handwritten image.', {
          code: 'NETWORK_ERROR',
          status: 0,
          retryable: true,
        })
      );
    };
    const form = new FormData();
    form.append('image', imageFile);
    if (titleHint?.trim()) form.append('titleHint', titleHint.trim());
    xhr.send(form);
  });
}

export async function analyzePreviousPapersApi(payload: {
  examTitle: string;
  papersText: string;
  syllabusText?: string;
  practiceCount: number;
}) {
  return requestJson<{
    success: boolean;
    data: {
      examTitle: string;
      disclaimer: string;
      summary: string;
      recurringTopics: Array<{
        topic: string;
        frequencyCount: number;
        weightagePercent: number;
        questionTypes: string[];
        samplePattern: string;
      }>;
      examTrends: string[];
      practicePaper: Array<{
        number: number;
        question: string;
        marks: number;
        topic: string;
        difficulty: 'easy' | 'medium' | 'hard';
        markingHint: string;
      }>;
    };
  }>('/api/ai/paper-analyzer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function evaluateStudentAnswerApi(payload: {
  materialTitle: string;
  materialContent: string;
  question: string;
  studentAnswer: string;
  maxMarks: number;
}) {
  return requestJson<{
    success: boolean;
    data: {
      marksAwarded: number;
      maxMarks: number;
      percentage: number;
      gradeBand: string;
      overallFeedback: string;
      rubric: Array<{
        criterion: string;
        score: number;
        maxScore: number;
        feedback: string;
      }>;
      strengths: string[];
      missingPoints: string[];
      structuralImprovements: string[];
      modelAnswer: string;
      citations: string[];
    };
  }>('/api/ai/evaluate-answer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function askBuddyApi(payload: {
  message: string;
  materialTitle?: string;
  materialContent?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}) {
  return requestJson<{
    success: boolean;
    data: {
      reply: string;
      mood: 'happy' | 'thinking' | 'celebrating' | 'reading' | 'waving';
      tip?: string;
    };
  }>('/api/ai/buddy', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ---------- Collaborative Study Rooms API ----------

export interface StudyRoomSummary {
  id: string;
  code: string;
  name: string;
  subject: string;
  hostName: string;
  memberCount: number;
  materialCount: number;
  hasQuiz: boolean;
  createdAt: string;
}

export interface StudyRoomFull {
  id: string;
  code: string;
  name: string;
  subject: string;
  hostName: string;
  createdAt: string;
  members: Array<{
    name: string;
    initials: string;
    joinedAt: string;
    quizzesCompleted: number;
    bestScorePercent: number;
    lastScorePercent: number | null;
  }>;
  sharedMaterials: Array<{
    id: string;
    title: string;
    sourceType: string;
    wordCount: number;
    extractedText: string;
    sharedBy: string;
    sharedAt: string;
  }>;
  activeQuiz: {
    id: string;
    title: string;
    questions: Array<{
      id: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      topic: string;
    }>;
    createdBy: string;
    createdAt: string;
  } | null;
  messages: Array<{
    id: string;
    author: string;
    initials: string;
    text: string;
    createdAt: string;
  }>;
}

export async function listRoomsApi() {
  return requestJson<{ success: boolean; rooms: StudyRoomSummary[] }>('/api/rooms', {
    method: 'GET',
  });
}

export async function createRoomApi(payload: {
  name: string;
  subject: string;
  hostName: string;
  hostInitials: string;
}) {
  return requestJson<{ success: boolean; room: StudyRoomFull }>('/api/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function joinRoomApi(payload: {
  code: string;
  memberName: string;
  memberInitials: string;
}) {
  return requestJson<{ success: boolean; room: StudyRoomFull }>('/api/rooms/join', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getRoomApi(code: string) {
  return requestJson<{ success: boolean; room: StudyRoomFull }>(
    `/api/rooms/${encodeURIComponent(code)}`,
    { method: 'GET' }
  );
}

export async function shareRoomMaterialApi(
  code: string,
  payload: {
    id: string;
    title: string;
    sourceType: string;
    wordCount: number;
    extractedText: string;
    sharedBy: string;
  }
) {
  return requestJson<{ success: boolean; room: StudyRoomFull }>(
    `/api/rooms/${encodeURIComponent(code)}/share-material`,
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function launchRoomQuizApi(
  code: string,
  payload: {
    title: string;
    createdBy: string;
    questions: Array<{
      id: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      topic: string;
    }>;
  }
) {
  return requestJson<{ success: boolean; room: StudyRoomFull }>(
    `/api/rooms/${encodeURIComponent(code)}/quiz`,
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function submitRoomQuizScoreApi(
  code: string,
  payload: { memberName: string; memberInitials: string; scorePercent: number }
) {
  return requestJson<{ success: boolean; room: StudyRoomFull }>(
    `/api/rooms/${encodeURIComponent(code)}/submit-quiz`,
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function postRoomMessageApi(
  code: string,
  payload: { author: string; initials: string; text: string }
) {
  return requestJson<{ success: boolean; room: StudyRoomFull }>(
    `/api/rooms/${encodeURIComponent(code)}/messages`,
    { method: 'POST', body: JSON.stringify(payload) }
  );
}
