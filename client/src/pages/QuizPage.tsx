import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AiErrorBanner,
  EmptyState,
  MaterialSelectorBar,
  SkeletonBlock,
} from '@/components/ui/Common';
import { ApiClientError, generateQuizApi } from '@/lib/api';
import { triggerBuddyReaction } from '@/lib/buddyEvents';
import { formatDuration } from '@/lib/gamification';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { QuizAttempt, QuizQuestion } from '@/types/studyverse';

export const QuizPage: React.FC = () => {
  const { activeMaterial, recordQuizAttempt, pushToast } = useStudyVerse();

  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [count, setCount] = useState(6);
  const [topic, setTopic] = useState('');
  const [questionType, setQuestionType] = useState<'mcq' | 'conceptual' | 'application' | 'mixed'>(
    'mixed'
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );

  // Active Quiz Session State
  const [quizTitle, setQuizTitle] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finishedAttempt, setFinishedAttempt] = useState<QuizAttempt | null>(null);

  useEffect(() => {
    if (questions.length === 0 || finishedAttempt) return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [questions.length, finishedAttempt]);

  const handleGenerateQuiz = async () => {
    if (!activeMaterial) return;
    setError(null);
    setLoading(true);
    setFinishedAttempt(null);

    try {
      const res = await generateQuizApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
        difficulty,
        count,
        topic: topic.trim() || undefined,
        questionType,
      });

      const mapped: QuizQuestion[] = res.data.questions.map((q, idx) => ({
        id: `qq-${Date.now()}-${idx}`,
        ...q,
      }));

      setQuizTitle(res.data.title);
      setQuestions(mapped);
      setCurrentIdx(0);
      setSelectedAnswers({});
      setElapsedSec(0);
      pushToast({
        title: 'AI Quiz Ready',
        description: `${mapped.length} ${difficulty} questions generated.`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to generate quiz.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    if (selectedAnswers[questionId] !== undefined) return; // Lock once answered for instant feedback
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    const targetQ = questions.find((q) => q.id === questionId);
    if (targetQ) {
      if (optionIdx === targetQ.correctIndex) {
        triggerBuddyReaction('quiz-correct', 'Spot on! Great answer!');
      } else {
        triggerBuddyReaction('quiz-wrong', "Almost! Check the explanation — you've got this!");
      }
    }
  };

  const handleFinishQuiz = () => {
    if (!activeMaterial || questions.length === 0) return;

    let score = 0;
    const topicMap = new Map<string, { correct: number; total: number }>();

    for (const q of questions) {
      const chosen = selectedAnswers[q.id];
      const isCorrect = chosen === q.correctIndex;
      if (isCorrect) score += 1;

      const cur = topicMap.get(q.topic) || { correct: 0, total: 0 };
      cur.total += 1;
      if (isCorrect) cur.correct += 1;
      topicMap.set(q.topic, cur);
    }

    const topicBreakdown = Array.from(topicMap.entries()).map(([t, s]) => ({
      topic: t,
      correct: s.correct,
      total: s.total,
      accuracy: Math.round((s.correct / s.total) * 100),
    }));

    const attempt: QuizAttempt = {
      id: `attempt-${Date.now()}`,
      materialId: activeMaterial.id,
      title: quizTitle,
      difficulty,
      questionType,
      questions,
      selectedAnswers,
      score,
      totalQuestions: questions.length,
      percentage: Math.round((score / questions.length) * 100),
      durationSeconds: elapsedSec,
      topicBreakdown,
      completedAt: new Date().toISOString(),
    };

    recordQuizAttempt(attempt);
    setFinishedAttempt(attempt);
    triggerBuddyReaction(
      attempt.percentage >= 70 ? 'quiz-success' : 'quiz-wrong',
      attempt.percentage >= 70
        ? `Awesome ${attempt.percentage}% score! Keep going!`
        : `Scored ${attempt.percentage}% — review weak topics and try again!`
    );
    pushToast({
      title: `Quiz Complete: ${attempt.percentage}%`,
      description: `Scored ${score}/${questions.length}. Results saved to Analytics.`,
      variant: 'success',
    });
  };

  const currentQuestion = questions[currentIdx];
  const answeredCount = Object.keys(selectedAnswers).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Quiz Generator
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize difficulty, topic, and question style to test understanding with instant explanations.
        </p>
      </div>

      <MaterialSelectorBar />

      {/* Quiz Configurator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="quiz-difficulty" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Difficulty
            </label>
            <select
              id="quiz-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          <div>
            <label htmlFor="quiz-count" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Questions
            </label>
            <select
              id="quiz-count"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              <option value={5}>5 Questions</option>
              <option value={8}>8 Questions</option>
              <option value={12}>12 Questions</option>
              <option value={15}>15 Questions</option>
            </select>
          </div>

          <div>
            <label htmlFor="quiz-type" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Question Type
            </label>
            <select
              id="quiz-type"
              value={questionType}
              onChange={(e) =>
                setQuestionType(
                  e.target.value as 'mcq' | 'conceptual' | 'application' | 'mixed'
                )
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="mixed">Mixed</option>
              <option value="mcq">Standard MCQ</option>
              <option value="conceptual">Conceptual Recall</option>
              <option value="application">Applied Problem Solving</option>
            </select>
          </div>

          <div>
            <label htmlFor="quiz-topic" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Topic Focus (Optional)
            </label>
            <input
              id="quiz-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Backpropagation"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={!activeMaterial || loading}
              onClick={handleGenerateQuiz}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Generate Quiz
            </button>
          </div>
        </div>
      </div>

      <AiErrorBanner error={error} onRetry={handleGenerateQuiz} onDismiss={() => setError(null)} />

      {!activeMaterial ? (
        <EmptyState
          icon={<HelpCircle className="h-6 w-6" />}
          title="No material selected"
          description="Upload or select a study material to create a quiz."
          action={
            <Link to="/workspace" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              Go to Content Import
            </Link>
          }
        />
      ) : loading ? (
        <SkeletonBlock lines={6} />
      ) : finishedAttempt ? (
        /* Results Dashboard */
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Quiz Performance Summary
                </h2>
                <p className="text-xs text-slate-500">{finishedAttempt.title}</p>
              </div>
              <button
                type="button"
                onClick={handleGenerateQuiz}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New Quiz
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-950">
                <p className="text-xs text-slate-500">Total Marks</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                  {finishedAttempt.score} / {finishedAttempt.totalQuestions}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-950">
                <p className="text-xs text-slate-500">Percentage</p>
                <p className="mt-1 text-2xl font-bold text-brand-600 dark:text-brand-400">
                  {finishedAttempt.percentage}%
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-950">
                <p className="text-xs text-slate-500">Correct / Incorrect</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                  <span className="text-emerald-600">{finishedAttempt.score}</span> /{' '}
                  <span className="text-rose-600">
                    {finishedAttempt.totalQuestions - finishedAttempt.score}
                  </span>
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-navy-950">
                <p className="text-xs text-slate-500">Time Taken</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                  {formatDuration(finishedAttempt.durationSeconds)}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                  Topic-Wise Accuracy
                </h3>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={finishedAttempt.topicBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="accuracy" name="Accuracy %" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Weak Areas & Improvement Suggestions
                </h3>
                {finishedAttempt.topicBreakdown.filter((t) => t.accuracy < 75).length === 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300">
                    Strong mastery across every tested topic! Try increasing difficulty to Hard or taking a timed Mock Exam.
                  </div>
                ) : (
                  finishedAttempt.topicBreakdown
                    .filter((t) => t.accuracy < 75)
                    .map((wt) => (
                      <div
                        key={wt.topic}
                        className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/20"
                      >
                        <p className="font-semibold text-amber-900 dark:text-amber-200">
                          {wt.topic} ({wt.accuracy}% accuracy)
                        </p>
                        <p className="mt-1 text-amber-800/90 dark:text-amber-300/90">
                          Revisit this topic in Smart Notes or ask the AI Tutor for worked examples before retesting.
                        </p>
                      </div>
                    ))
                )}
                <Link
                  to="/analytics"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  Run AI Weakness Diagnostics in Analytics →
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : questions.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="Ready to generate your quiz"
          description={`Select your preferred difficulty and click "Generate Quiz" to create questions from "${activeMaterial.title}".`}
        />
      ) : (
        /* Active Quiz Runner */
        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                Question {currentIdx + 1} of {questions.length} • {currentQuestion.topic}
              </p>
              <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                {quizTitle}
              </h2>
            </div>
            <div className="sv-tabular flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-navy-950 dark:text-slate-300">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDuration(elapsedSec)}
            </div>
          </div>

          <h3 className="text-base font-semibold leading-snug text-slate-900 dark:text-white sm:text-lg">
            {currentQuestion.question}
          </h3>

          <div className="mt-5 space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const selected = selectedAnswers[currentQuestion.id];
              const isAnswered = selected !== undefined;
              const isCorrect = idx === currentQuestion.correctIndex;
              const isSelected = selected === idx;

              let style =
                'border-slate-200 bg-slate-50/70 hover:border-brand-300 dark:border-slate-700 dark:bg-navy-950';
              if (isAnswered) {
                if (isCorrect) {
                  style =
                    'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-200';
                } else if (isSelected && !isCorrect) {
                  style =
                    'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-600 dark:bg-rose-950/40 dark:text-rose-200';
                } else {
                  style = 'border-slate-200 opacity-65 dark:border-slate-800';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(currentQuestion.id, idx)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left text-sm transition ${style}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-current/20 text-xs font-bold">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt}</span>
                  </div>
                  {isAnswered && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  {isAnswered && isSelected && !isCorrect && (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedAnswers[currentQuestion.id] !== undefined && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-navy-950">
              <p className="font-semibold text-slate-900 dark:text-white">
                Explanation ({currentQuestion.sourceRef}):
              </p>
              <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">
                {currentQuestion.explanation}
              </p>
              {currentQuestion.wrongOptionNotes && (
                <p className="mt-2 text-slate-500 dark:text-slate-400">
                  <strong>Why distractors miss:</strong> {currentQuestion.wrongOptionNotes}
                </p>
              )}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => i - 1)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              Previous
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                Next Question
              </button>
            ) : (
              <button
                type="button"
                disabled={answeredCount === 0}
                onClick={handleFinishQuiz}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Finish & View Results ({answeredCount}/{questions.length} answered)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
