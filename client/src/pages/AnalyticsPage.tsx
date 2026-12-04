import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AiErrorBanner, EmptyState } from '@/components/ui/Common';
import { analyzePerformanceApi, ApiClientError } from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';

export const AnalyticsPage: React.FC = () => {
  const { state, setAnalyticsInsight, pushToast } = useStudyVerse();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );

  // Real aggregated topic stats from quizAttempts
  const topicAccuracy = useMemo(() => {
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
      .map(([topic, s]) => ({
        topic,
        correct: s.correct,
        total: s.total,
        accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
      }))
      .sort((a, b) => a.accuracy - b.accuracy);
  }, [state.quizAttempts]);

  const scoreTrend = useMemo(() => {
    return [...state.quizAttempts]
      .reverse()
      .map((a, idx) => ({
        label: `#${idx + 1}`,
        title: a.title,
        score: a.percentage,
      }));
  }, [state.quizAttempts]);

  const strongTopics = topicAccuracy.filter((t) => t.accuracy >= 75);
  const weakTopics = topicAccuracy.filter((t) => t.accuracy < 75);

  // Actual missed questions from quiz attempts
  const repeatedMistakes = useMemo(() => {
    const missed: Array<{ question: string; topic: string; quiz: string }> = [];
    for (const attempt of state.quizAttempts) {
      for (const q of attempt.questions) {
        const chosen = attempt.selectedAnswers[q.id];
        if (chosen !== q.correctIndex) {
          missed.push({ question: q.question, topic: q.topic, quiz: attempt.title });
        }
      }
    }
    return missed.slice(0, 8);
  }, [state.quizAttempts]);

  const handleRunAiDiagnostics = async () => {
    if (state.quizAttempts.length === 0) return;
    setError(null);
    setLoading(true);
    try {
      const payload = state.quizAttempts.slice(0, 10).map((a) => ({
        title: a.title,
        scorePercent: a.percentage,
        topicBreakdown: a.topicBreakdown.map((t) => ({
          topic: t.topic,
          correct: t.correct,
          total: t.total,
        })),
        missedQuestions: a.questions
          .filter((q) => a.selectedAnswers[q.id] !== q.correctIndex)
          .map((q) => q.question),
      }));

      const res = await analyzePerformanceApi({ attempts: payload });
      setAnalyticsInsight({
        ...res.data,
        generatedAt: new Date().toISOString(),
      });
      pushToast({
        title: 'AI Weakness Diagnostics Complete',
        description: 'Personalized study recommendations updated from your real quiz history.',
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to run AI analytics.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setLoading(false);
    }
  };

  const actionRouteMap = {
    notes: '/notes',
    flashcards: '/flashcards',
    quiz: '/quiz',
    tutor: '/tutor',
    revision: '/revision',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Learning Analytics & Smart Weakness Detector
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real performance tracking computed strictly from your completed quizzes and mock exams.
          </p>
        </div>

        <button
          type="button"
          disabled={state.quizAttempts.length === 0 || loading}
          onClick={handleRunAiDiagnostics}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-brand-700 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate AI Weakness Report
        </button>
      </div>

      <AiErrorBanner
        error={error}
        onRetry={handleRunAiDiagnostics}
        onDismiss={() => setError(null)}
      />

      {state.quizAttempts.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" />}
          title="No quiz or exam history yet"
          description="Complete at least one quiz or mock exam to unlock real topic accuracy charts and weakness detection."
          action={
            <Link to="/quiz" className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">
              Take an AI Quiz
            </Link>
          }
        />
      ) : (
        <>
          {/* Summary Banner */}
          <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-5 dark:border-brand-900/60 dark:bg-brand-950/30">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {strongTopics.length > 0 && weakTopics.length > 0
                ? `Diagnostic Snapshot: You are performing strongly in ${strongTopics
                    .map((t) => `"${t.topic}"`)
                    .slice(0, 2)
                    .join(', ')}, while "${weakTopics[0].topic}" (${
                    weakTopics[0].accuracy
                  }% accuracy) needs targeted revision.`
                : weakTopics.length > 0
                ? `Diagnostic Snapshot: Focus your next review on "${weakTopics[0].topic}" (${weakTopics[0].accuracy}% accuracy).`
                : 'Diagnostic Snapshot: Strong mastery across all tested topics! Challenge yourself with Hard mode or the Exam Simulator.'}
            </p>
          </div>

          {/* Charts Row */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Accuracy by Topic
                </h2>
                <BarChart3 className="h-4 w-4 text-brand-500" />
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topicAccuracy}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="accuracy" name="Accuracy %" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Score Improvement Over Time
                </h2>
                <TrendingUp className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scoreTrend}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="score"
                      name="Score %"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Strong vs Weak + Missed Questions */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Strong Topics (&ge;75%)
              </h3>
              {strongTopics.length === 0 ? (
                <p className="text-xs text-slate-500">No topics at 75%+ yet.</p>
              ) : (
                <div className="space-y-2">
                  {strongTopics.map((t) => (
                    <div
                      key={t.topic}
                      className="flex items-center justify-between rounded-xl bg-emerald-50/60 px-3 py-2 text-xs dark:bg-emerald-950/20"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {t.topic}
                      </span>
                      <span className="font-bold text-emerald-600">{t.accuracy}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-4 w-4" />
                Weak Topics (&lt;75%)
              </h3>
              {weakTopics.length === 0 ? (
                <p className="text-xs text-slate-500">Great job — no weak topics detected!</p>
              ) : (
                <div className="space-y-2">
                  {weakTopics.map((t) => (
                    <div
                      key={t.topic}
                      className="flex items-center justify-between rounded-xl bg-rose-50/60 px-3 py-2 text-xs dark:bg-rose-950/20"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {t.topic}
                      </span>
                      <span className="font-bold text-rose-600">{t.accuracy}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Award className="h-4 w-4 text-amber-500" />
                Recent Missed Questions
              </h3>
              {repeatedMistakes.length === 0 ? (
                <p className="text-xs text-slate-500">Zero mistakes across recorded attempts.</p>
              ) : (
                <div className="max-h-52 space-y-2 overflow-y-auto">
                  {repeatedMistakes.map((m, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-navy-950"
                    >
                      <p className="font-medium text-slate-800 dark:text-slate-200">{m.question}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">Topic: {m.topic}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* AI Generated Personalized Recommendations */}
          {state.analyticsInsight && (
            <div className="rounded-2xl border border-brand-200 bg-white p-6 shadow-soft dark:border-brand-900/60 dark:bg-navy-900">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                <Sparkles className="h-4 w-4" />
                Gemini AI Diagnostic Recommendations
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {state.analyticsInsight.overallAssessment}
              </p>

              {state.analyticsInsight.repeatedMistakes.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold text-slate-500">OBSERVED PATTERNS</p>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {state.analyticsInsight.repeatedMistakes.map((rm, idx) => (
                      <li key={idx}>• {rm}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {state.analyticsInsight.recommendations.map((rec, idx) => (
                  <Link
                    key={idx}
                    to={actionRouteMap[rec.actionType] || '/workspace'}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:border-brand-400 dark:border-slate-800 dark:bg-navy-950"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-brand-600 dark:text-brand-400">
                      <span className="uppercase">{rec.actionType}</span>
                      <BookOpen className="h-3.5 w-3.5" />
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {rec.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{rec.reason}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
