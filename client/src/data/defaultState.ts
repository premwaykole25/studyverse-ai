import type { StudyVersePersistedState } from '@/types/studyverse';

export function createDefaultState(): StudyVersePersistedState {
  return {
    profile: {
      name: '',
      email: '',
      institution: '',
      targetExam: '',
      avatarInitials: '',
      isAuthenticated: false,
      xp: 0,
      streakDays: 0,
      lastActiveDate: '',
      earnedBadges: [],
    },
    settings: {
      theme: 'light',
      defaultTutorLanguage: 'en',
      dailyStudyGoalMinutes: 90,
      soundEffects: true,
    },
    activeMaterialId: null,
    materials: [],
    notes: [],
    flashcardDecks: [],
    quizAttempts: [],
    tutorThreads: [],
    mindMaps: [],
    revisionSheets: [],
    studyPlans: [],
    paperAnalyses: [],
    answerEvaluations: [],
    activityLogs: [],
    analyticsInsight: null,
    notifications: [
      {
        id: 'welcome-notif',
        title: 'Welcome to StudyVerse AI',
        description:
          'Upload a PDF, PowerPoint, Word doc, text excerpt, handwritten note photo, or YouTube lecture in My Materials to get started.',
        type: 'info',
        read: false,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}
