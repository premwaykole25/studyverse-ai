import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AiErrorBanner, EmptyState, SkeletonBlock } from '@/components/ui/Common';
import { ApiClientError, generateStudyPlanApi } from '@/lib/api';
import { triggerBuddyReaction } from '@/lib/buddyEvents';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { StudyPlanRecord } from '@/types/studyverse';

interface SubjectDraft {
  name: string;
  chaptersText: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export const StudyPlannerPage: React.FC = () => {
  const { state, saveStudyPlan, toggleStudyPlanTask, pushToast } = useStudyVerse();

  const defaultExamDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  }, []);

  const [examDate, setExamDate] = useState(defaultExamDate);
  const [dailyHours, setDailyHours] = useState(3);
  const [goalNote, setGoalNote] = useState('');
  const [subjects, setSubjects] = useState<SubjectDraft[]>([
    {
      name: 'Machine Learning',
      chaptersText: 'Neural Networks, Backpropagation, Regularization',
      difficulty: 'hard',
    },
    {
      name: 'Physics',
      chaptersText: 'Thermodynamic Laws, Carnot Engine, Entropy',
      difficulty: 'medium',
    },
  ]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );

  const activePlan = state.studyPlans[0] || null;

  const progressStats = useMemo(() => {
    if (!activePlan) return { total: 0, completed: 0, pending: 0, pct: 0 };
    const tasks = activePlan.dailySchedule.flatMap((d) => d.tasks);
    const completed = tasks.filter((t) => t.completed).length;
    return {
      total: tasks.length,
      completed,
      pending: tasks.length - completed,
      pct: tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0,
    };
  }, [activePlan]);

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedSubjects = subjects
      .map((s) => ({
        name: s.name.trim(),
        chapters: s.chaptersText
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        difficulty: s.difficulty,
      }))
      .filter((s) => s.name && s.chapters.length > 0);

    if (cleanedSubjects.length === 0) {
      setError({ message: 'Please enter at least one subject and one chapter.' });
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await generateStudyPlanApi({
        subjects: cleanedSubjects,
        examDate,
        dailyHours,
        goalNote: goalNote.trim() || undefined,
      });

      const created: StudyPlanRecord = {
        id: `plan-${Date.now()}`,
        planTitle: res.data.planTitle,
        strategySummary: res.data.strategySummary,
        examDate,
        dailyHours,
        createdAt: new Date().toISOString(),
        dailySchedule: res.data.dailySchedule.map((day) => ({
          ...day,
          tasks: day.tasks.map((t) => ({ ...t, completed: false })),
        })),
      };

      saveStudyPlan(created);
      pushToast({
        title: 'AI Study Plan Generated',
        description: `Created a ${created.dailySchedule.length}-day personalized timetable.`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to generate study plan.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Study Planner
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Generate a personalized spaced-repetition timetable balancing exam deadlines, difficulty, and study hours.
        </p>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleGeneratePlan}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="planner-exam-date" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Target Exam Date
            </label>
            <input
              id="planner-exam-date"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label htmlFor="planner-daily-hours" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Available Study Hours / Day
            </label>
            <input
              id="planner-daily-hours"
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label htmlFor="planner-focus-note" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Focus Note (Optional)
            </label>
            <input
              id="planner-focus-note"
              type="text"
              value={goalNote}
              onChange={(e) => setGoalNote(e.target.value)}
              placeholder="e.g., Extra practice on formulas"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Subjects & Chapters (comma-separated)
            </span>
            <button
              type="button"
              onClick={() =>
                setSubjects((prev) => [
                  ...prev,
                  { name: '', chaptersText: '', difficulty: 'medium' },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-navy-950 dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Subject
            </button>
          </div>

          {subjects.map((subj, idx) => (
            <div key={idx} className="grid gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                value={subj.name}
                onChange={(e) =>
                  setSubjects((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s))
                  )
                }
                placeholder="Subject name"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 sm:col-span-3"
              />
              <input
                type="text"
                value={subj.chaptersText}
                onChange={(e) =>
                  setSubjects((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, chaptersText: e.target.value } : s))
                  )
                }
                placeholder="Chapters (e.g., Chapter 1, Chapter 2)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 sm:col-span-6"
              />
              <select
                value={subj.difficulty}
                onChange={(e) =>
                  setSubjects((prev) =>
                    prev.map((s, i) =>
                      i === idx
                        ? { ...s, difficulty: e.target.value as 'easy' | 'medium' | 'hard' }
                        : s
                    )
                  )
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 sm:col-span-2"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <button
                type="button"
                disabled={subjects.length <= 1}
                onClick={() => setSubjects((prev) => prev.filter((_, i) => i !== idx))}
                className="flex items-center justify-center rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 disabled:opacity-30 dark:border-slate-700 sm:col-span-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate Personalized Timetable
        </button>
      </form>

      <AiErrorBanner error={error} onDismiss={() => setError(null)} />

      {loading ? (
        <SkeletonBlock lines={6} />
      ) : !activePlan ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No study timetable generated yet"
          description="Add your subjects, chapters, and exam date above to create an actionable daily plan."
        />
      ) : (
        <div className="space-y-5">
          {/* Progress Overview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="text-xs text-slate-500">
                  Exam Date: {activePlan.examDate} • {activePlan.dailyHours}h/day
                </span>
                <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {activePlan.planTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {activePlan.strategySummary}
                </p>
              </div>
              <div className="min-w-[180px] rounded-xl bg-slate-50 p-3 dark:bg-navy-950">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Completion</span>
                  <span className="text-brand-600 dark:text-brand-400">{progressStats.pct}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${progressStats.pct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {progressStats.completed} completed • {progressStats.pending} pending
                </p>
              </div>
            </div>
          </div>

          {/* Daily Timetable */}
          <div className="grid gap-4 md:grid-cols-2">
            {activePlan.dailySchedule.map((day) => (
              <div
                key={day.dayNumber}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900"
              >
                <div className="mb-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                    {day.dateLabel}
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {day.focusTheme}
                  </h3>
                </div>

                <div className="space-y-2.5">
                  {day.tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        toggleStudyPlanTask(activePlan.id, day.dayNumber, task.id);
                        if (!task.completed) {
                          triggerBuddyReaction('chapter-complete', 'Task completed! Victory dance!');
                        }
                      }}
                      className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                        task.completed
                          ? 'border-emerald-200 bg-emerald-50/40 opacity-75 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                          : 'border-slate-200 bg-slate-50/60 hover:border-brand-300 dark:border-slate-800 dark:bg-navy-950'
                      }`}
                    >
                      {task.completed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span
                            className={`text-xs font-bold ${
                              task.completed
                                ? 'line-through text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {task.subject}: {task.chapter}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                            <Clock className="h-3 w-3" />
                            {task.durationMinutes}m
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {task.description}
                        </p>
                        <div className="mt-1.5 flex gap-1.5">
                          <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                            {task.taskType}
                          </span>
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {task.priority} priority
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
