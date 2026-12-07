import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Camera,
  FileSearch,
  Flame,
  FolderOpen,
  Layers,
  Mic,
  PenTool,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getSourceIcon } from '@/components/ui/Common';
import { useStudyVerse } from '@/store/StudyVerseContext';

export const DashboardPage: React.FC = () => {
  const { state, setActiveMaterialId, serverHealth } = useStudyVerse();
  const navigate = useNavigate();

  const totalSessions = state.activityLogs.length;
  const totalMaterials = state.materials.length;
  const completedFlashcards = state.flashcardDecks.reduce(
    (sum, deck) => sum + deck.cards.filter((c) => c.status === 'known').length,
    0
  );
  const totalFlashcards = state.flashcardDecks.reduce((sum, deck) => sum + deck.cards.length, 0);

  const avgQuizScore = useMemo(() => {
    if (state.quizAttempts.length === 0) return null;
    const sum = state.quizAttempts.reduce((acc, a) => acc + a.percentage, 0);
    return Math.round(sum / state.quizAttempts.length);
  }, [state.quizAttempts]);

  const weeklyData = useMemo(() => {
    const days: Array<{ day: string; date: string; minutes: number; xp: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const matching = state.activityLogs.filter((l) => l.date === iso);
      days.push({
        day: dayName,
        date: iso,
        minutes: matching.reduce((s, l) => s + l.minutesSpent, 0),
        xp: matching.reduce((s, l) => s + l.xpEarned, 0),
      });
    }
    return days;
  }, [state.activityLogs]);

  const weakTopics = useMemo(() => {
    const map = new Map<string, { correct: number; total: number }>();
    for (const attempt of state.quizAttempts) {
      for (const tb of attempt.topicBreakdown) {
        const cur = map.get(tb.topic) || { correct: 0, total: 0 };
        cur.correct += tb.correct;
        cur.total += tb.total;
        map.set(tb.topic, cur);
      }
    }
    return Array.from(map.entries())
      .map(([topic, stats]) => ({
        topic,
        accuracy: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
        attempts: stats.total,
      }))
      .filter((t) => t.accuracy < 75)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 4);
  }, [state.quizAttempts]);

  const [nowMs] = useState(() => Date.now());

  const upcomingExams = useMemo(() => {
    return state.studyPlans.map((plan) => {
      const allTasks = plan.dailySchedule.flatMap((d) => d.tasks);
      const done = allTasks.filter((t) => t.completed).length;
      const daysLeft = Math.ceil(
        (new Date(plan.examDate).getTime() - nowMs) / (1000 * 60 * 60 * 24)
      );
      return {
        id: plan.id,
        title: plan.planTitle,
        examDate: plan.examDate,
        daysLeft,
        progress: allTasks.length > 0 ? Math.round((done / allTasks.length) * 100) : 0,
      };
    });
  }, [state.studyPlans, nowMs]);

  const recommendation = useMemo(() => {
    if (state.materials.length === 0) {
      return {
        title: 'Upload Your First Study Material',
        desc: 'Import a PDF, PowerPoint, DOCX, YouTube lecture, or handwritten note photo to unlock all AI study tools.',
        cta: 'Go to Content Import',
        to: '/workspace',
      };
    }
    if (weakTopics.length > 0) {
      return {
        title: `Strengthen Weak Topic: ${weakTopics[0].topic}`,
        desc: `Your current accuracy on "${weakTopics[0].topic}" is ${weakTopics[0].accuracy}%. Practice targeted questions or talk to the Voice Teacher.`,
        cta: 'Practice in Quiz Generator',
        to: '/quiz',
      };
    }
    const pendingCards = totalFlashcards - completedFlashcards;
    if (pendingCards > 0) {
      return {
        title: `Review ${pendingCards} Pending Flashcards`,
        desc: 'Active recall solidifies long-term memory faster than passive re-reading.',
        cta: 'Open Flashcards',
        to: '/flashcards',
      };
    }
    return {
      title: 'Test Yourself with Answer Evaluation',
      desc: 'Write a full exam answer and get rubric-based marks and missing-point feedback.',
      cta: 'Open Answer Evaluator',
      to: '/answer-evaluator',
    };
  }, [state.materials.length, weakTopics, totalFlashcards, completedFlashcards]);

  const studioShortcuts = [
    { label: 'Voice Teacher', desc: 'Speak & listen', icon: Mic, to: '/voice-teacher', color: 'text-indigo-500' },
    { label: 'Handwritten OCR', desc: 'Scan note photos', icon: Camera, to: '/handwritten-scanner', color: 'text-violet-500' },
    { label: 'Paper Analyzer', desc: 'Recurring topics', icon: FileSearch, to: '/paper-analyzer', color: 'text-blue-500' },
    { label: 'Answer Evaluator', desc: 'Rubric grading', icon: PenTool, to: '/answer-evaluator', color: 'text-emerald-500' },
    { label: 'Mind Maps', desc: 'Visual concepts', icon: Layers, to: '/mind-maps', color: 'text-amber-500' },
    { label: 'Study Rooms', desc: 'Live peer collab', icon: Users, to: '/study-rooms', color: 'text-rose-500' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-navy-900 via-brand-950 to-indigo-950 p-6 text-white shadow-elevated dark:border-slate-800 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-brand-300" />
              {state.profile.institution} • {state.profile.targetExam}
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, {state.profile.name.split(' ')[0] || 'Student'}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-indigo-200">
              {serverHealth.aiConfigured
                ? 'Google Gemini AI is active and ready. Upload documents, scan handwritten notes, or join a collaborative study room.'
                : 'Upload your documents or explore your study workspace. Configure GEMINI_API_KEY on the backend server to enable AI generation.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/handwritten-scanner"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <Camera className="h-4 w-4" />
              Scan Notes
            </Link>
            <Link
              to="/workspace"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-navy-900 shadow-soft transition hover:bg-indigo-50"
            >
              <Play className="h-4 w-4 fill-brand-600 text-brand-600" />
              Start Learning
            </Link>
          </div>
        </div>
      </div>

      {/* Real Stats Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sv-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Study Sessions</span>
            <Layers className="h-4 w-4 text-brand-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{totalSessions}</p>
          <p className="mt-1 text-xs text-slate-500">Logged activities</p>
        </div>

        <div className="sv-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Materials Uploaded</span>
            <FolderOpen className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{totalMaterials}</p>
          <p className="mt-1 text-xs text-slate-500">Documents &amp; lectures</p>
        </div>

        <div className="sv-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Flashcards Mastered</span>
            <Zap className="h-4 w-4 text-violet-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {completedFlashcards}
            <span className="text-sm font-normal text-slate-400"> / {totalFlashcards}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Marked as Known</p>
        </div>

        <div className="sv-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Quiz Average</span>
            <Award className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {avgQuizScore !== null ? `${avgQuizScore}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {state.quizAttempts.length} {state.quizAttempts.length === 1 ? 'quiz' : 'quizzes'}
          </p>
        </div>

        <div className="sv-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Learning Streak</span>
            <Flame className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {state.profile.streakDays} days
          </p>
          <p className="mt-1 text-xs text-slate-500">{state.profile.xp} XP total</p>
        </div>
      </div>

      {/* Specialized AI Studio Shortcuts */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {studioShortcuts.map((s) => {
          const Icon = s.icon;
          return (
            <Link key={s.to} to={s.to} className="sv-card-hover flex flex-col justify-between p-4">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-navy-950">
                <Icon className={`h-4 w-4 ${s.color}`} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{s.label}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">{s.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Weekly Graph + Recommended Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="sv-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Weekly Learning Activity
              </h2>
              <p className="text-xs text-slate-500">
                Minutes studied per day from your recorded StudyVerse sessions
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">
              <TrendingUp className="h-3.5 w-3.5" />
              Last 7 days
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="studyMinutesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.35} />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  name="Minutes"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#studyMinutesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-indigo-50 p-5 shadow-soft dark:border-brand-900/60 dark:from-brand-950/40 dark:to-navy-900">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-300">
              <Target className="h-4 w-4" />
              Recommended Next Activity
            </div>
            <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
              {recommendation.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {recommendation.desc}
            </p>
            <Link to={recommendation.to} className="sv-btn-primary mt-4 py-2 text-xs">
              {recommendation.cta}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="sv-card flex-1 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Weak Topics</h3>
              <Link
                to="/analytics"
                className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
              >
                Full diagnostics
              </Link>
            </div>
            {weakTopics.length === 0 ? (
              <p className="text-xs text-slate-500">
                No weak topics flagged yet. Complete quizzes to detect accuracy gaps automatically.
              </p>
            ) : (
              <div className="space-y-2.5">
                {weakTopics.map((wt) => (
                  <div
                    key={wt.topic}
                    className="flex items-center justify-between rounded-xl border border-rose-200/70 bg-rose-50/50 px-3 py-2 text-xs dark:border-rose-900/50 dark:bg-rose-950/20"
                  >
                    <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                      <AlertCircle className="h-3.5 w-3.5 text-rose-500" />
                      {wt.topic}
                    </span>
                    <span className="font-bold text-rose-600 dark:text-rose-400">{wt.accuracy}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Materials + Upcoming Exams */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="sv-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Study Materials
            </h2>
            <Link
              to="/workspace"
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Manage all
            </Link>
          </div>
          {state.materials.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500">
                No materials yet. Upload your first document or scan handwritten notes to begin.
              </p>
              <Link to="/workspace" className="sv-btn-primary mt-3 py-2 text-xs">
                Import First Material
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {state.materials.slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-brand-200 dark:border-slate-800 dark:bg-navy-950/50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-soft dark:bg-navy-900">
                      {getSourceIcon(m.sourceType)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {m.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.sourceType.toUpperCase()} • {m.wordCount} words
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMaterialId(m.id);
                      navigate('/notes');
                    }}
                    className="sv-btn-secondary shrink-0 px-3 py-1.5"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Study
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sv-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Exams &amp; Plans
            </h2>
            <Link
              to="/planner"
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Open planner
            </Link>
          </div>
          {upcomingExams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500">No exam timelines created yet.</p>
              <Link to="/planner" className="sv-btn-primary mt-3 py-2 text-xs">
                Create AI Study Plan
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingExams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-navy-950/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-brand-500" />
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {ex.title}
                      </p>
                    </div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {ex.daysLeft >= 0 ? `${ex.daysLeft}d left` : 'Past due'}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                    <span>Exam Date: {ex.examDate}</span>
                    <span>{ex.progress}% tasks done</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all"
                      style={{ width: `${ex.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
