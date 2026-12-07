import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Loader2,
  PenTool,
  Sparkles,
} from 'lucide-react';
import {
  AiErrorBanner,
  EmptyState,
  MaterialSelectorBar,
  SkeletonBlock,
} from '@/components/ui/Common';
import { ApiClientError, evaluateStudentAnswerApi } from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { AnswerEvaluationRecord } from '@/types/studyverse';

export const AnswerEvaluatorPage: React.FC = () => {
  const { state, activeMaterial, saveAnswerEvaluation, pushToast } = useStudyVerse();

  const [question, setQuestion] = useState('');
  const [maxMarks, setMaxMarks] = useState(10);
  const [studentAnswer, setStudentAnswer] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );

  const latestEval = state.answerEvaluations?.[0] || null;
  const wordCount = studentAnswer.trim() ? studentAnswer.trim().split(/\s+/).length : 0;

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMaterial) return;
    if (question.trim().length < 5) {
      setError({ message: 'Please enter the exam question (at least 5 characters).' });
      return;
    }
    if (studentAnswer.trim().length < 15) {
      setError({ message: 'Please write your answer before submitting for evaluation.' });
      return;
    }

    setError(null);
    setEvaluating(true);
    try {
      const res = await evaluateStudentAnswerApi({
        materialTitle: activeMaterial.title,
        materialContent: activeMaterial.extractedText,
        question: question.trim(),
        studentAnswer: studentAnswer.trim(),
        maxMarks,
      });

      const record: AnswerEvaluationRecord = {
        id: `eval-${Date.now()}`,
        materialId: activeMaterial.id,
        materialTitle: activeMaterial.title,
        question: question.trim(),
        studentAnswer: studentAnswer.trim(),
        ...res.data,
        createdAt: new Date().toISOString(),
      };
      saveAnswerEvaluation(record);
      pushToast({
        title: `Answer Evaluated: ${record.marksAwarded}/${record.maxMarks}`,
        description: `${record.gradeBand} (${record.percentage}%)`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Evaluation failed.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Answer Evaluator
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Practice long-form exam writing and receive rubric-based grading, missing points, and a model answer grounded in your material.
        </p>
      </div>

      <MaterialSelectorBar />

      <AiErrorBanner error={error} onDismiss={() => setError(null)} />

      {!activeMaterial ? (
        <EmptyState
          icon={<PenTool className="h-6 w-6" />}
          title="No study material selected"
          description="Upload or select a reference study material so the evaluator can grade against your syllabus."
          action={
            <Link to="/workspace" className="sv-btn-primary">
              Import Material
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Answer Composer */}
          <form onSubmit={handleEvaluate} className="sv-card space-y-4 p-5 lg:col-span-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="eval-question" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Exam Question *
                </label>
                <input
                  id="eval-question"
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="e.g., Explain backpropagation and the vanishing gradient problem."
                  className="sv-input"
                />
              </div>
              <div>
                <label htmlFor="eval-max-marks" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Max Marks
                </label>
                <select
                  id="eval-max-marks"
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(Number(e.target.value))}
                  className="sv-input"
                >
                  <option value={5}>5 Marks</option>
                  <option value={10}>10 Marks</option>
                  <option value={15}>15 Marks</option>
                  <option value={20}>20 Marks</option>
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                <label htmlFor="eval-student-answer" className="font-semibold text-slate-600 dark:text-slate-400">
                  Your Written Answer *
                </label>
                <span>{wordCount} words</span>
              </div>
              <textarea
                id="eval-student-answer"
                rows={12}
                value={studentAnswer}
                onChange={(e) => setStudentAnswer(e.target.value)}
                placeholder="Write your full structured exam answer here (include definitions, key steps, examples, and formulas)..."
                className="sv-input leading-relaxed"
              />
            </div>

            <button type="submit" disabled={evaluating} className="sv-btn-primary w-full">
              {evaluating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Grading Against Rubric...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Evaluate My Answer
                </>
              )}
            </button>
          </form>

          {/* Rubric & Evaluation Breakdown */}
          <div className="space-y-4 lg:col-span-7">
            {evaluating ? (
              <SkeletonBlock lines={8} />
            ) : !latestEval ? (
              <EmptyState
                icon={<PenTool className="h-6 w-6" />}
                title="Write an answer to get rubric grading"
                description="Your score, criterion breakdown, missing concepts from the material, and a model answer will appear here."
              />
            ) : (
              <div className="sv-card space-y-5 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                      {latestEval.gradeBand}
                    </span>
                    <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                      {latestEval.question}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {latestEval.overallFeedback}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-600 px-5 py-3 text-center text-white shadow-soft">
                    <p className="text-2xl font-extrabold">
                      {latestEval.marksAwarded} / {latestEval.maxMarks}
                    </p>
                    <p className="text-[11px] font-medium text-indigo-100">
                      {latestEval.percentage}% Estimated Score
                    </p>
                  </div>
                </div>

                {/* Marking Rubric */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Marking Rubric Breakdown
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {latestEval.rubric.map((r, i) => {
                      const pct = r.maxScore > 0 ? Math.round((r.score / r.maxScore) * 100) : 0;
                      return (
                        <div
                          key={i}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-navy-950"
                        >
                          <div className="flex justify-between text-xs font-bold">
                            <span>{r.criterion}</span>
                            <span className="text-brand-600 dark:text-brand-400">
                              {r.score} / {r.maxScore}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-brand-600"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                            {r.feedback}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Strengths & Missing Points */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                    <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Accurate Points Covered
                    </h4>
                    <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {latestEval.strengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-900/50 dark:bg-rose-950/20">
                    <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Missing Key Points
                    </h4>
                    <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {latestEval.missingPoints.map((m, i) => (
                        <li key={i}>• {m}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Structural Tips */}
                {latestEval.structuralImprovements.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-navy-950">
                    <p className="font-bold text-slate-900 dark:text-white">
                      Structure &amp; Presentation Improvements
                    </p>
                    <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-400">
                      {latestEval.structuralImprovements.map((tip, i) => (
                        <li key={i}>• {tip}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Model Answer */}
                <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 dark:border-brand-900/60 dark:bg-brand-950/25">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                    Model High-Scoring Answer
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    {latestEval.modelAnswer}
                  </p>
                  {latestEval.citations.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {latestEval.citations.map((c, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-navy-900 dark:text-brand-300"
                        >
                          <BookMarked className="h-2.5 w-2.5" />
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
