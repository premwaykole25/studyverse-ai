import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flag,
  Loader2,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  AiErrorBanner,
  EmptyState,
  MaterialSelectorBar,
  SkeletonBlock,
} from '@/components/ui/Common';
import { ApiClientError, generateMockExamApi } from '@/lib/api';
import { triggerBuddyReaction } from '@/lib/buddyEvents';
import { formatDuration } from '@/lib/gamification';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { QuizAttempt, QuizQuestion } from '@/types/studyverse';

export const ExamSimulatorPage: React.FC = () => {
  const { activeMaterial, recordQuizAttempt, pushToast } = useStudyVerse();

  const [questionCount, setQuestionCount] = useState(10);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );

  const [examTitle, setExamTitle] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAtSec, setStartedAtSec] = useState(0);
  const [submittedAttempt, setSubmittedAttempt] = useState<QuizAttempt | null>(null);

  const submitExam = useCallback(() => {
    if (!activeMaterial || questions.length === 0 || submittedAttempt) return;

    let score = 0;
    const topicMap = new Map<string, { correct: number; total: number }>();

    for (const q of questions) {
      const chosen = answers[q.id];
      const ok = chosen === q.correctIndex;
      if (ok) score += 1;
      const cur = topicMap.get(q.topic) || { correct: 0, total: 0 };
      cur.total += 1;
      if (ok) cur.correct += 1;
      topicMap.set(q.topic, cur);
    }

    const topicBreakdown = Array.from(topicMap.entries()).map(([topic, stats]) => ({
      topic,
      correct: stats.correct,
      total: stats.total,
      accuracy: Math.round((stats.correct / stats.total) * 100),
    }));

    const elapsed = Math.max(1, startedAtSec - secondsLeft);
    const attempt: QuizAttempt = {
      id: `exam-${Date.now()}`,
      materialId: activeMaterial.id,
      title: examTitle,
      difficulty,
      questionType: 'mixed',
      isExam: true,
      questions,
      selectedAnswers: answers,
      flaggedQuestions: Array.from(flagged),
      score,
      totalQuestions: questions.length,
      percentage: Math.round((score / questions.length) * 100),
      durationSeconds: elapsed,
      topicBreakdown,
      completedAt: new Date().toISOString(),
    };

    recordQuizAttempt(attempt);
    setSubmittedAttempt(attempt);
    triggerBuddyReaction(
      attempt.percentage >= 70 ? 'quiz-success' : 'quiz-wrong',
      attempt.percentage >= 70
        ? `Mock exam nailed: ${attempt.percentage}%!`
        : `Exam reviewed (${attempt.percentage}%) — let's strengthen weak areas!`
    );
    pushToast({
      title: `Mock Exam Submitted: ${attempt.percentage}%`,
      description: `Scored ${score}/${questions.length} in ${formatDuration(elapsed)}.`,
      variant: 'success',
    });
  }, [
    activeMaterial,
    answers,
    difficulty,
    examTitle,
    flagged,
    pushToast,
    questions,
    recordQuizAttempt,
    secondsLeft,
    startedAtSec,
    submittedAttempt,
  ]);

  // Countdown timer
  useEffect(() => {
    if (questions.length === 0 || submittedAttempt) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          queueMicrotask(() => submitExam());
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [questions.length, submittedAttempt, submitExam]);

  const startMockExam = async () => {
    if (!activeMaterial) return;
    setError(null);
    setLoading(true);
    setSubmittedAttempt(null);

    try {
      const res = await generateMockExamApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
        questionCount,
        difficulty,
      });

      const mapped: QuizQuestion[] = res.data.questions.map((q, idx) => ({
        id: `exq-${Date.now()}-${idx}`,
        ...q,
      }));

      const totalSec = durationMinutes * 60;
      setExamTitle(res.data.title);
      setQuestions(mapped);
      setCurrentIdx(0);
      setAnswers({});
      setFlagged(new Set());
      setStartedAtSec(totalSec);
      setSecondsLeft(totalSec);
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to generate mock exam.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleFlag = (qId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const currentQ = questions[currentIdx];
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Exam Simulator
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Timed mock examination platform with question navigator, review flags, and detailed answer review.
        </p>
      </div>

      {questions.length === 0 && <MaterialSelectorBar />}

      {questions.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900">
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="exam-question-count" className="mb-1 block text-xs font-semibold text-slate-500">Questions</label>
              <select
                id="exam-question-count"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              >
                <option value={5}>5 Questions</option>
                <option value={10}>10 Questions</option>
                <option value={15}>15 Questions</option>
                <option value={20}>20 Questions</option>
              </select>
            </div>
            <div>
              <label htmlFor="exam-duration" className="mb-1 block text-xs font-semibold text-slate-500">
                Duration (Minutes)
              </label>
              <select
                id="exam-duration"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              >
                <option value={5}>5 Minutes</option>
                <option value={10}>10 Minutes</option>
                <option value={15}>15 Minutes</option>
                <option value={30}>30 Minutes</option>
                <option value={45}>45 Minutes</option>
              </select>
            </div>
            <div>
              <label htmlFor="exam-difficulty" className="mb-1 block text-xs font-semibold text-slate-500">Difficulty</label>
              <select
                id="exam-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={!activeMaterial || loading}
                onClick={startMockExam}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Start Mock Exam
              </button>
            </div>
          </div>
        </div>
      )}

      <AiErrorBanner error={error} onRetry={startMockExam} onDismiss={() => setError(null)} />

      {!activeMaterial ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="No material selected"
          description="Select or upload a study material to launch a timed mock exam."
          action={
            <Link to="/workspace" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              Import Material
            </Link>
          }
        />
      ) : loading ? (
        <SkeletonBlock lines={7} />
      ) : submittedAttempt ? (
        /* Exam Results & Detailed Review */
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Mock Exam Results: {submittedAttempt.percentage}%
                </h2>
                <p className="text-xs text-slate-500">
                  {submittedAttempt.score} of {submittedAttempt.totalQuestions} correct • Completed in{' '}
                  {formatDuration(submittedAttempt.durationSeconds)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuestions([]);
                    setSubmittedAttempt(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Configure New Exam
                </button>
                <Link
                  to="/analytics"
                  className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  AI Performance Analysis
                </Link>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {submittedAttempt.questions.map((q, idx) => {
                const chosen = submittedAttempt.selectedAnswers[q.id];
                const isCorrect = chosen === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-4 ${
                      isCorrect
                        ? 'border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/50 dark:bg-emerald-950/15'
                        : 'border-rose-200 bg-rose-50/30 dark:border-rose-900/50 dark:bg-rose-950/15'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Q{idx + 1}. {q.question}
                      </p>
                      {isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                      )}
                    </div>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                      <strong>Your Answer:</strong>{' '}
                      {chosen !== undefined ? q.options[chosen] : 'Not answered'} •{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        Correct Answer:
                      </strong>{' '}
                      {q.options[q.correctIndex]}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {q.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : questions.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="Configure your mock exam above"
          description="Set question count, exam duration, and difficulty to begin a realistic timed test."
        />
      ) : (
        /* Live Exam Runner */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Question Workspace */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900 lg:col-span-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                  Question {currentIdx + 1} of {questions.length}
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{examTitle}</h2>
              </div>

              <div
                className={`sv-tabular flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-bold ${
                  secondsLeft < 60
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                    : 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                }`}
              >
                <Clock className="h-4 w-4" />
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </div>
            </div>

            <h3 className="text-base font-semibold leading-relaxed text-slate-900 dark:text-white sm:text-lg">
              {currentQ.question}
            </h3>

            <div className="mt-5 space-y-2.5">
              {currentQ.options.map((opt, idx) => {
                const isSelected = answers[currentQ.id] === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }))}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition ${
                      isSelected
                        ? 'border-brand-500 bg-brand-50/70 font-medium text-brand-950 dark:border-brand-500 dark:bg-brand-950/40 dark:text-white'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-700 dark:bg-navy-950'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        isSelected
                          ? 'bg-brand-600 text-white'
                          : 'border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => toggleFlag(currentQ.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                    flagged.has(currentQ.id)
                      ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {flagged.has(currentQ.id) ? 'Marked for Review' : 'Mark for Review'}
                </button>
                {answers[currentQ.id] !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => {
                        const copy = { ...prev };
                        delete copy[currentQ.id];
                        return copy;
                      })
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-500 dark:border-slate-700"
                  >
                    Clear Response
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => i - 1)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  Previous
                </button>
                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => i + 1)}
                    className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    Save & Next
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={submitExam}
                    className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Submit Examination
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Question Palette Sidebar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900 lg:col-span-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Question Navigator</h3>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isAnswered = answers[q.id] !== undefined;
                const isFlagged = flagged.has(q.id);
                const isCurrent = idx === currentIdx;

                let cls = 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300';
                if (isFlagged) cls = 'border-amber-400 bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200';
                else if (isAnswered) cls = 'border-emerald-500 bg-emerald-500 text-white';

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${cls} ${
                      isCurrent ? 'ring-2 ring-brand-500 ring-offset-1' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-1.5 border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Answered</span>
                <span className="font-bold text-emerald-600">{Object.keys(answers).length}</span>
              </div>
              <div className="flex justify-between">
                <span>Marked for Review</span>
                <span className="font-bold text-amber-600">{flagged.size}</span>
              </div>
              <div className="flex justify-between">
                <span>Remaining</span>
                <span className="font-bold">
                  {questions.length - Object.keys(answers).length}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={submitExam}
              className="mt-5 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Submit Examination
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
