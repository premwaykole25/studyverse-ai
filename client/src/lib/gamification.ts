export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  requirement: string;
  iconName: 'upload' | 'book' | 'zap' | 'award' | 'flame' | 'brain' | 'target';
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'first-upload',
    name: 'Knowledge Seeker',
    description: 'Uploaded your first study material.',
    requirement: 'Upload 1 document or video',
    iconName: 'upload',
  },
  {
    id: 'note-architect',
    name: 'Note Architect',
    description: 'Generated AI Smart Notes for a study chapter.',
    requirement: 'Generate 1 Smart Notes set',
    iconName: 'book',
  },
  {
    id: 'recall-master',
    name: 'Recall Master',
    description: 'Marked 10+ flashcards as Known.',
    requirement: 'Master 10 flashcards',
    iconName: 'zap',
  },
  {
    id: 'quiz-ace',
    name: 'Quiz Ace',
    description: 'Scored 80% or higher on an AI Quiz or Mock Exam.',
    requirement: 'Score >= 80% on any quiz',
    iconName: 'award',
  },
  {
    id: 'streak-3',
    name: 'Momentum Builder',
    description: 'Maintained a 3-day learning streak.',
    requirement: 'Reach a 3-day study streak',
    iconName: 'flame',
  },
  {
    id: 'visual-thinker',
    name: 'Visual Thinker',
    description: 'Explored a concept using an AI Mind Map.',
    requirement: 'Generate 1 Mind Map',
    iconName: 'brain',
  },
  {
    id: 'exam-ready',
    name: 'Exam Ready',
    description: 'Completed an AI Mock Exam simulation.',
    requirement: 'Finish 1 Mock Exam',
    iconName: 'target',
  },
];

export function calculateLevel(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  const levels = [
    { level: 1, minXp: 0, title: 'Curious Learner' },
    { level: 2, minXp: 150, title: 'Focused Scholar' },
    { level: 3, minXp: 400, title: 'Concept Builder' },
    { level: 4, minXp: 800, title: 'Synthesis Strategist' },
    { level: 5, minXp: 1400, title: 'Exam Tactician' },
    { level: 6, minXp: 2200, title: 'Mastery Fellow' },
    { level: 7, minXp: 3200, title: 'StudyVerse Luminary' },
  ];

  let current = levels[0];
  let next = levels[1];

  for (let i = 0; i < levels.length; i++) {
    if (xp >= levels[i].minXp) {
      current = levels[i];
      next = levels[i + 1] || {
        level: levels[i].level + 1,
        minXp: levels[i].minXp + 1200,
        title: 'Grandmaster',
      };
    }
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const progress = Math.min(100, Math.round(((xp - current.minXp) / span) * 100));

  return {
    level: current.level,
    title: current.title,
    currentLevelXp: xp - current.minXp,
    nextLevelXp: span,
    progressPercent: progress,
  };
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
