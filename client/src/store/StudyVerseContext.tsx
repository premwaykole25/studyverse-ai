import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createDefaultState } from '@/data/defaultState';
import { checkServerHealth } from '@/lib/api';
import { clearPersistedState, loadPersistedState, savePersistedState } from '@/lib/db';
import { getTodayIsoDate } from '@/lib/gamification';
import type {
  ActivityLog,
  AnalyticsInsight,
  AnswerEvaluationRecord,
  AppSettings,
  FlashcardDeck,
  Material,
  MindMapRecord,
  PaperAnalysisRecord,
  QuizAttempt,
  RevisionSheetRecord,
  ServerHealth,
  SmartNotesData,
  StudyPlanRecord,
  StudyVersePersistedState,
  TutorThread,
  UserProfile,
} from '@/types/studyverse';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info' | 'warning';
}

interface StudyVerseContextValue {
  state: StudyVersePersistedState;
  hydrated: boolean;
  serverHealth: ServerHealth;
  refreshHealth: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  activeMaterial: Material | null;
  setActiveMaterialId: (id: string | null) => void;

  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleTheme: () => void;
  signOut: () => void;

  addMaterial: (material: Material) => void;
  deleteMaterial: (id: string) => void;
  saveNotes: (notes: SmartNotesData) => void;
  saveFlashcardDeck: (deck: FlashcardDeck) => void;
  updateFlashcardStatus: (
    deckId: string,
    cardId: string,
    status: 'unreviewed' | 'known' | 'needs-revision'
  ) => void;
  recordQuizAttempt: (attempt: QuizAttempt) => void;
  saveTutorThread: (thread: TutorThread) => void;
  saveMindMap: (mindMap: MindMapRecord) => void;
  saveRevisionSheet: (sheet: RevisionSheetRecord) => void;
  saveStudyPlan: (plan: StudyPlanRecord) => void;
  toggleStudyPlanTask: (planId: string, dayNumber: number, taskId: string) => void;
  savePaperAnalysis: (analysis: PaperAnalysisRecord) => void;
  saveAnswerEvaluation: (evaluation: AnswerEvaluationRecord) => void;
  setAnalyticsInsight: (insight: AnalyticsInsight | null) => void;

  markNotificationsRead: () => void;
  resetAllData: () => Promise<void>;
}

const StudyVerseContext = createContext<StudyVerseContextValue | null>(null);

function computeStreak(prevLastDate: string, prevStreak: number): number {
  const today = getTodayIsoDate();
  if (prevLastDate === today) return Math.max(1, prevStreak);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayIso = yesterday.toISOString().split('T')[0];
  if (prevLastDate === yesterdayIso) return prevStreak + 1;
  return 1;
}

function evaluateBadges(next: StudyVersePersistedState): string[] {
  const badges = new Set(next.profile.earnedBadges);
  if (next.materials.length > 0) badges.add('first-upload');
  if (next.notes.length > 0) badges.add('note-architect');
  const knownCount = next.flashcardDecks.reduce(
    (acc, d) => acc + d.cards.filter((c) => c.status === 'known').length,
    0
  );
  if (knownCount >= 10) badges.add('recall-master');
  if (next.quizAttempts.some((q) => q.percentage >= 80)) badges.add('quiz-ace');
  if (next.profile.streakDays >= 3) badges.add('streak-3');
  if (next.mindMaps.length > 0) badges.add('visual-thinker');
  if (next.quizAttempts.some((q) => q.isExam)) badges.add('exam-ready');
  return Array.from(badges);
}

function appendXpAndActivity(
  prev: StudyVersePersistedState,
  log: Omit<ActivityLog, 'id' | 'date' | 'timestamp'>
): StudyVersePersistedState {
  const today = getTodayIsoDate();
  const streakDays = computeStreak(prev.profile.lastActiveDate, prev.profile.streakDays);
  const entry: ActivityLog = {
    ...log,
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: today,
    timestamp: new Date().toISOString(),
  };

  const next: StudyVersePersistedState = {
    ...prev,
    profile: {
      ...prev.profile,
      xp: prev.profile.xp + log.xpEarned,
      streakDays,
      lastActiveDate: today,
    },
    activityLogs: [entry, ...prev.activityLogs].slice(0, 200),
  };

  next.profile.earnedBadges = evaluateBadges(next);
  return next;
}

export const StudyVerseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<StudyVersePersistedState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [serverHealth, setServerHealth] = useState<ServerHealth>({
    checked: false,
    reachable: false,
    aiConfigured: false,
    model: 'gemini-3.5-flash-lite',
  });

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await checkServerHealth();
      setServerHealth({
        checked: true,
        reachable: true,
        aiConfigured: res.aiConfigured,
        model: res.model,
      });
    } catch {
      setServerHealth({
        checked: true,
        reachable: false,
        aiConfigured: false,
        model: 'gemini-3.5-flash-lite',
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [saved, health] = await Promise.all([
        loadPersistedState(),
        checkServerHealth().catch(() => null),
      ]);
      if (!active) return;
      if (saved) {
        setState({
          ...createDefaultState(),
          ...saved,
          paperAnalyses: saved.paperAnalyses ?? [],
          answerEvaluations: saved.answerEvaluations ?? [],
        });
      }
      if (health) {
        setServerHealth({
          checked: true,
          reachable: true,
          aiConfigured: health.aiConfigured,
          model: health.model,
        });
      } else {
        setServerHealth({
          checked: true,
          reachable: false,
          aiConfigured: false,
          model: 'gemini-3.5-flash-lite',
        });
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    savePersistedState(state);
  }, [state, hydrated]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  const activeMaterial = useMemo(() => {
    if (state.materials.length === 0) return null;
    return state.materials.find((m) => m.id === state.activeMaterialId) || state.materials[0];
  }, [state.materials, state.activeMaterialId]);

  const setActiveMaterialId = useCallback((id: string | null) => {
    setState((prev) => ({ ...prev, activeMaterialId: id }));
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => {
      const updatedName = patch.name ?? prev.profile.name;
      const initials =
        updatedName
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0].toUpperCase())
          .join('') || 'SV';

      return {
        ...prev,
        profile: {
          ...prev.profile,
          ...patch,
          avatarInitials: patch.avatarInitials || initials,
        },
      };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

  const signOut = useCallback(() => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, isAuthenticated: false },
    }));
  }, []);

  const addMaterial = useCallback((material: Material) => {
    setState((prev) => {
      const base: StudyVersePersistedState = {
        ...prev,
        materials: [material, ...prev.materials.filter((m) => m.id !== material.id)],
        activeMaterialId: material.id,
      };
      return appendXpAndActivity(base, {
        type: 'upload',
        title: `Imported "${material.title}"`,
        xpEarned: 35,
        minutesSpent: 10,
      });
    });
  }, []);

  const deleteMaterial = useCallback((id: string) => {
    setState((prev) => {
      const remaining = prev.materials.filter((m) => m.id !== id);
      return {
        ...prev,
        materials: remaining,
        notes: prev.notes.filter((n) => n.materialId !== id),
        flashcardDecks: prev.flashcardDecks.filter((d) => d.materialId !== id),
        tutorThreads: prev.tutorThreads.filter((t) => t.materialId !== id),
        mindMaps: prev.mindMaps.filter((m) => m.materialId !== id),
        revisionSheets: prev.revisionSheets.filter((r) => r.materialId !== id),
        activeMaterialId:
          prev.activeMaterialId === id ? remaining[0]?.id ?? null : prev.activeMaterialId,
      };
    });
  }, []);

  const saveNotes = useCallback((notesItem: SmartNotesData) => {
    setState((prev) => {
      const existing = prev.notes.some((n) => n.id === notesItem.id);
      const nextNotes = existing
        ? prev.notes.map((n) => (n.id === notesItem.id ? notesItem : n))
        : [notesItem, ...prev.notes];

      const base: StudyVersePersistedState = { ...prev, notes: nextNotes };
      if (existing) return base;

      return appendXpAndActivity(base, {
        type: 'notes',
        title: `Generated Smart Notes: ${notesItem.chapterTitle}`,
        xpEarned: 45,
        minutesSpent: 15,
      });
    });
  }, []);

  const saveFlashcardDeck = useCallback((deck: FlashcardDeck) => {
    setState((prev) => {
      const existing = prev.flashcardDecks.some((d) => d.id === deck.id);
      const nextDecks = existing
        ? prev.flashcardDecks.map((d) => (d.id === deck.id ? deck : d))
        : [deck, ...prev.flashcardDecks];

      const base: StudyVersePersistedState = { ...prev, flashcardDecks: nextDecks };
      if (existing) return base;

      return appendXpAndActivity(base, {
        type: 'flashcards',
        title: `Created Flashcard Deck: ${deck.title}`,
        xpEarned: 35,
        minutesSpent: 12,
      });
    });
  }, []);

  const updateFlashcardStatus = useCallback(
    (deckId: string, cardId: string, status: 'unreviewed' | 'known' | 'needs-revision') => {
      setState((prev) => {
        let earned = 0;
        const nextDecks = prev.flashcardDecks.map((deck) => {
          if (deck.id !== deckId) return deck;
          return {
            ...deck,
            updatedAt: new Date().toISOString(),
            cards: deck.cards.map((c) => {
              if (c.id !== cardId) return c;
              if (c.status !== 'known' && status === 'known') earned = 8;
              return { ...c, status };
            }),
          };
        });

        const next: StudyVersePersistedState = {
          ...prev,
          flashcardDecks: nextDecks,
          profile: {
            ...prev.profile,
            xp: prev.profile.xp + earned,
          },
        };
        next.profile.earnedBadges = evaluateBadges(next);
        return next;
      });
    },
    []
  );

  const recordQuizAttempt = useCallback((attempt: QuizAttempt) => {
    setState((prev) => {
      const base: StudyVersePersistedState = {
        ...prev,
        quizAttempts: [attempt, ...prev.quizAttempts],
      };
      const xpEarned = Math.max(
        25,
        Math.round(attempt.percentage * 0.8) + (attempt.isExam ? 40 : 15)
      );
      return appendXpAndActivity(base, {
        type: attempt.isExam ? 'exam' : 'quiz',
        title: `${attempt.isExam ? 'Completed Mock Exam' : 'Completed Quiz'}: ${attempt.title} (${attempt.percentage}%)`,
        xpEarned,
        minutesSpent: Math.max(5, Math.round(attempt.durationSeconds / 60)),
      });
    });
  }, []);

  const saveTutorThread = useCallback((thread: TutorThread) => {
    setState((prev) => {
      const exists = prev.tutorThreads.some((t) => t.id === thread.id);
      const nextThreads = exists
        ? prev.tutorThreads.map((t) => (t.id === thread.id ? thread : t))
        : [thread, ...prev.tutorThreads];
      const base: StudyVersePersistedState = { ...prev, tutorThreads: nextThreads };
      return appendXpAndActivity(base, {
        type: 'tutor',
        title: `AI Tutor Session: ${thread.title}`,
        xpEarned: 15,
        minutesSpent: 8,
      });
    });
  }, []);

  const saveMindMap = useCallback((mindMap: MindMapRecord) => {
    setState((prev) => {
      const nextMaps = [mindMap, ...prev.mindMaps.filter((m) => m.id !== mindMap.id)];
      const base: StudyVersePersistedState = { ...prev, mindMaps: nextMaps };
      return appendXpAndActivity(base, {
        type: 'mindmap',
        title: `Generated Mind Map: ${mindMap.centralTopic}`,
        xpEarned: 35,
        minutesSpent: 10,
      });
    });
  }, []);

  const saveRevisionSheet = useCallback((sheet: RevisionSheetRecord) => {
    setState((prev) => {
      const nextSheets = [sheet, ...prev.revisionSheets.filter((s) => s.id !== sheet.id)];
      const base: StudyVersePersistedState = { ...prev, revisionSheets: nextSheets };
      return appendXpAndActivity(base, {
        type: 'revision',
        title: `Generated Revision Sheet: ${sheet.title}`,
        xpEarned: 30,
        minutesSpent: 10,
      });
    });
  }, []);

  const saveStudyPlan = useCallback((plan: StudyPlanRecord) => {
    setState((prev) => {
      const nextPlans = [plan, ...prev.studyPlans.filter((p) => p.id !== plan.id)];
      const base: StudyVersePersistedState = { ...prev, studyPlans: nextPlans };
      return appendXpAndActivity(base, {
        type: 'planner',
        title: `Created AI Study Plan: ${plan.planTitle}`,
        xpEarned: 30,
        minutesSpent: 10,
      });
    });
  }, []);

  const toggleStudyPlanTask = useCallback(
    (planId: string, dayNumber: number, taskId: string) => {
      setState((prev) => {
        let completedNow = false;
        const nextPlans = prev.studyPlans.map((plan) => {
          if (plan.id !== planId) return plan;
          return {
            ...plan,
            dailySchedule: plan.dailySchedule.map((day) => {
              if (day.dayNumber !== dayNumber) return day;
              return {
                ...day,
                tasks: day.tasks.map((task) => {
                  if (task.id !== taskId) return task;
                  completedNow = !task.completed;
                  return { ...task, completed: !task.completed };
                }),
              };
            }),
          };
        });

        const base: StudyVersePersistedState = { ...prev, studyPlans: nextPlans };
        if (completedNow) {
          return appendXpAndActivity(base, {
            type: 'planner',
            title: 'Completed Study Plan Task',
            xpEarned: 20,
            minutesSpent: 25,
          });
        }
        return base;
      });
    },
    []
  );

  const setAnalyticsInsight = useCallback((insight: AnalyticsInsight | null) => {
    setState((prev) => ({ ...prev, analyticsInsight: insight }));
  }, []);

  const savePaperAnalysis = useCallback((analysis: PaperAnalysisRecord) => {
    setState((prev) => {
      const base: StudyVersePersistedState = {
        ...prev,
        paperAnalyses: [analysis, ...(prev.paperAnalyses || [])].slice(0, 25),
      };
      return appendXpAndActivity(base, {
        type: 'exam',
        title: `Analyzed Previous Paper: ${analysis.examTitle}`,
        xpEarned: 40,
        minutesSpent: 15,
      });
    });
  }, []);

  const saveAnswerEvaluation = useCallback((evaluation: AnswerEvaluationRecord) => {
    setState((prev) => {
      const base: StudyVersePersistedState = {
        ...prev,
        answerEvaluations: [evaluation, ...(prev.answerEvaluations || [])].slice(0, 40),
      };
      return appendXpAndActivity(base, {
        type: 'quiz',
        title: `Evaluated Answer (${evaluation.marksAwarded}/${evaluation.maxMarks})`,
        xpEarned: 35,
        minutesSpent: 12,
      });
    });
  }, []);

  const markNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const resetAllData = useCallback(async () => {
    await clearPersistedState();
    setState(createDefaultState());
    pushToast({
      title: 'Workspace Cleared',
      description: 'All local StudyVerse data has been reset.',
      variant: 'info',
    });
  }, [pushToast]);

  return (
    <StudyVerseContext.Provider
      value={{
        state,
        hydrated,
        serverHealth,
        refreshHealth,
        toasts,
        pushToast,
        dismissToast,
        activeMaterial,
        setActiveMaterialId,
        updateProfile,
        updateSettings,
        toggleTheme,
        signOut,
        addMaterial,
        deleteMaterial,
        saveNotes,
        saveFlashcardDeck,
        updateFlashcardStatus,
        recordQuizAttempt,
        saveTutorThread,
        saveMindMap,
        saveRevisionSheet,
        saveStudyPlan,
        toggleStudyPlanTask,
        savePaperAnalysis,
        saveAnswerEvaluation,
        setAnalyticsInsight,
        markNotificationsRead,
        resetAllData,
      }}
    >
      {children}
    </StudyVerseContext.Provider>
  );
};

export function useStudyVerse() {
  const ctx = useContext(StudyVerseContext);
  if (!ctx) {
    throw new Error('useStudyVerse must be used inside StudyVerseProvider');
  }
  return ctx;
}
