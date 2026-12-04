export type MaterialSourceType =
  | 'pdf'
  | 'pptx'
  | 'ppt'
  | 'docx'
  | 'doc'
  | 'txt'
  | 'youtube'
  | 'ocr'
  | 'text';

export interface Material {
  id: string;
  title: string;
  subject?: string;
  sourceType: MaterialSourceType;
  fileName?: string;
  fileSize?: number;
  extractedText: string;
  wordCount: number;
  pageCount?: number;
  slideCount?: number;
  ocrRequired?: boolean;
  warning?: string;
  createdAt: string;
  updatedAt: string;
}

export type NotesMode = 'quick' | 'detailed' | 'beginner' | 'exam' | 'last-minute';

export interface SmartNotesData {
  id: string;
  materialId: string;
  mode: NotesMode;
  chapterTitle: string;
  introduction: string;
  topics: Array<{
    title: string;
    explanation: string;
    keyTakeaway?: string;
  }>;
  definitions: Array<{
    term: string;
    definition: string;
  }>;
  keyPoints: string[];
  examples: Array<{
    title: string;
    detail: string;
  }>;
  advantagesDisadvantages: {
    advantages: string[];
    disadvantages: string[];
  };
  formulas: Array<{
    name: string;
    expression: string;
    meaning: string;
  }>;
  summary: string;
  examQuestions: Array<{
    question: string;
    marks: string;
    answerOutline: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  sourceRef: string;
  status: 'unreviewed' | 'known' | 'needs-revision';
}

export interface FlashcardDeck {
  id: string;
  materialId: string;
  title: string;
  cards: Flashcard[];
  createdAt: string;
  updatedAt: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  wrongOptionNotes?: string;
  topic: string;
  sourceRef: string;
}

export interface QuizAttempt {
  id: string;
  materialId: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questionType: 'mcq' | 'conceptual' | 'application' | 'mixed';
  isExam?: boolean;
  questions: QuizQuestion[];
  selectedAnswers: Record<string, number>;
  flaggedQuestions?: string[];
  score: number;
  totalQuestions: number;
  percentage: number;
  durationSeconds: number;
  topicBreakdown: Array<{
    topic: string;
    correct: number;
    total: number;
    accuracy: number;
  }>;
  completedAt: string;
}

export type TutorLanguage = 'en' | 'hi' | 'mr';
export type TutorMode = 'standard' | 'beginner' | 'examples' | 'summarize' | 'practice' | 'formula';

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  foundInMaterial?: boolean;
  citations?: string[];
  followUpSuggestions?: string[];
  language?: TutorLanguage;
  mode?: TutorMode;
  createdAt: string;
}

export interface TutorThread {
  id: string;
  materialId: string;
  title: string;
  messages: TutorMessage[];
  updatedAt: string;
}

export interface MindMapBranchNode {
  id: string;
  label: string;
  description: string;
  category: 'core' | 'concept' | 'definition' | 'formula' | 'example';
  children?: MindMapBranchNode[];
}

export interface MindMapRecord {
  id: string;
  materialId: string;
  centralTopic: string;
  summary: string;
  branches: MindMapBranchNode[];
  createdAt: string;
}

export interface RevisionSheetRecord {
  id: string;
  materialId: string;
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
  createdAt: string;
}

export interface StudyPlanTask {
  id: string;
  subject: string;
  chapter: string;
  taskType: 'study' | 'practice' | 'revision' | 'mock-test';
  durationMinutes: number;
  priority: 'high' | 'medium' | 'low';
  description: string;
  completed: boolean;
}

export interface StudyPlanDay {
  dayNumber: number;
  dateLabel: string;
  focusTheme: string;
  tasks: StudyPlanTask[];
}

export interface StudyPlanRecord {
  id: string;
  planTitle: string;
  strategySummary: string;
  examDate: string;
  dailyHours: number;
  dailySchedule: StudyPlanDay[];
  createdAt: string;
}

export interface AnalyticsInsight {
  overallAssessment: string;
  strongTopics: string[];
  weakTopics: string[];
  repeatedMistakes: string[];
  recommendations: Array<{
    title: string;
    actionType: 'notes' | 'flashcards' | 'quiz' | 'tutor' | 'revision';
    reason: string;
  }>;
  generatedAt: string;
}

export interface ActivityLog {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'upload' | 'notes' | 'flashcards' | 'quiz' | 'exam' | 'tutor' | 'mindmap' | 'revision' | 'planner';
  title: string;
  xpEarned: number;
  minutesSpent: number;
  timestamp: string;
}

export interface UserProfile {
  name: string;
  email: string;
  institution: string;
  targetExam: string;
  avatarInitials: string;
  isAuthenticated: boolean;
  xp: number;
  streakDays: number;
  lastActiveDate: string;
  earnedBadges: string[];
}

export interface AppSettings {
  theme: 'light' | 'dark';
  defaultTutorLanguage: TutorLanguage;
  dailyStudyGoalMinutes: number;
  soundEffects: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: 'info' | 'warning' | 'success';
  read: boolean;
  createdAt: string;
}

export interface ServerHealth {
  checked: boolean;
  reachable: boolean;
  aiConfigured: boolean;
  model: string;
}

export interface PaperAnalysisRecord {
  id: string;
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
  createdAt: string;
}

export interface AnswerEvaluationRecord {
  id: string;
  materialId: string;
  materialTitle: string;
  question: string;
  studentAnswer: string;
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
  createdAt: string;
}

export interface StudyVersePersistedState {
  profile: UserProfile;
  settings: AppSettings;
  activeMaterialId: string | null;
  materials: Material[];
  notes: SmartNotesData[];
  flashcardDecks: FlashcardDeck[];
  quizAttempts: QuizAttempt[];
  tutorThreads: TutorThread[];
  mindMaps: MindMapRecord[];
  revisionSheets: RevisionSheetRecord[];
  studyPlans: StudyPlanRecord[];
  paperAnalyses: PaperAnalysisRecord[];
  answerEvaluations: AnswerEvaluationRecord[];
  activityLogs: ActivityLog[];
  analyticsInsight: AnalyticsInsight | null;
  notifications: NotificationItem[];
}
