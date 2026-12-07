import React, { useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSearch,
  FileUp,
  Loader2,
  Printer,
  Sparkles,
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
import { AiErrorBanner, EmptyState, SkeletonBlock } from '@/components/ui/Common';
import { analyzePreviousPapersApi, ApiClientError, uploadMaterialFile } from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { PaperAnalysisRecord } from '@/types/studyverse';

export const PaperAnalyzerPage: React.FC = () => {
  const { state, savePaperAnalysis, pushToast } = useStudyVerse();

  const [examTitle, setExamTitle] = useState('');
  const [papersText, setPapersText] = useState('');
  const [selectedSyllabusId, setSelectedSyllabusId] = useState('');
  const [practiceCount, setPracticeCount] = useState(8);
  const [extractingFile, setExtractingFile] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );
  const [showHints, setShowHints] = useState<Record<number, boolean>>({});

  const latestAnalysis = state.paperAnalyses?.[0] || null;

  const handlePaperFileUpload = async (file: File) => {
    setExtractingFile(true);
    setError(null);
    try {
      const res = await uploadMaterialFile(file);
      const separator = papersText.trim() ? '\n\n--- NEXT PAPER ---\n\n' : '';
      setPapersText((prev) => `${prev}${separator}[${res.material.title}]\n${res.material.extractedText}`);
      if (!examTitle.trim()) setExamTitle(res.material.title);
      pushToast({
        title: 'Question Paper Extracted',
        description: `Added ${res.material.wordCount} words from "${file.name}".`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({ message: apiErr?.message || 'Could not extract file text.' });
    } finally {
      setExtractingFile(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || papersText.trim().length < 40) {
      setError({
        message: 'Enter an exam title and upload or paste at least 40 characters of previous question papers.',
      });
      return;
    }

    const syllabusMat = state.materials.find((m) => m.id === selectedSyllabusId);
    setError(null);
    setAnalyzing(true);
    try {
      const res = await analyzePreviousPapersApi({
        examTitle: examTitle.trim(),
        papersText: papersText.trim(),
        syllabusText: syllabusMat?.extractedText,
        practiceCount,
      });

      const record: PaperAnalysisRecord = {
        id: `pa-${Date.now()}`,
        ...res.data,
        createdAt: new Date().toISOString(),
      };
      savePaperAnalysis(record);
      pushToast({
        title: 'Paper Pattern Analysis Ready',
        description: `Identified ${record.recurringTopics.length} recurring topics and generated ${record.practicePaper.length} practice questions.`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Paper analysis failed.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const exportPracticePaper = () => {
    if (!latestAnalysis) return;
    const lines = [
      `# Practice Paper: ${latestAnalysis.examTitle}`,
      `> ${latestAnalysis.disclaimer}`,
      '',
      '## Recurring Topics Summary',
      ...latestAnalysis.recurringTopics.map(
        (t) => `- **${t.topic}** — ${t.frequencyCount} occurrences (~${t.weightagePercent}% weightage)`
      ),
      '',
      '## Practice Questions',
      ...latestAnalysis.practicePaper.flatMap((q) => [
        `${q.number}. (${q.marks} marks | ${q.topic} | ${q.difficulty}) ${q.question}`,
        `   *Marking Hint:* ${q.markingHint}`,
        '',
      ]),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${latestAnalysis.examTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-practice.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Previous Paper Analyzer
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload historical question papers and syllabus notes to spot recurring topics and generate pattern-aligned practice papers.
        </p>
      </div>

      {/* Input Form */}
      <form onSubmit={handleAnalyze} className="no-print sv-card space-y-4 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pa-exam-title" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Exam / Course Title *
            </label>
            <input
              id="pa-exam-title"
              type="text"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="e.g., CS-304 End Semester Exam"
              className="sv-input"
            />
          </div>
          <div>
            <label htmlFor="pa-syllabus-select" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Syllabus / Reference Material (Optional)
            </label>
            <select
              id="pa-syllabus-select"
              value={selectedSyllabusId}
              onChange={(e) => setSelectedSyllabusId(e.target.value)}
              className="sv-input"
            >
              <option value="">None (analyze papers only)</option>
              {state.materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pa-practice-count" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Practice Questions to Generate
            </label>
            <select
              id="pa-practice-count"
              value={practiceCount}
              onChange={(e) => setPracticeCount(Number(e.target.value))}
              className="sv-input"
            >
              <option value={5}>5 Questions</option>
              <option value={8}>8 Questions</option>
              <option value={12}>12 Questions</option>
            </select>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="pa-papers-text" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Previous Question Paper(s) Text *
            </label>
            <label className="sv-btn-secondary cursor-pointer">
              {extractingFile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileUp className="h-3.5 w-3.5 text-brand-500" />
              )}
              Upload Paper (PDF/DOCX/TXT)
              <input
                type="file"
                accept=".pdf,.docx,.doc,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePaperFileUpload(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <textarea
            id="pa-papers-text"
            rows={6}
            value={papersText}
            onChange={(e) => setPapersText(e.target.value)}
            placeholder="Upload one or more PDF/DOCX question papers above, or paste past exam questions here..."
            className="sv-input font-mono text-xs"
          />
        </div>

        <button type="submit" disabled={analyzing} className="sv-btn-primary">
          {analyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing Recurring Topics...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Analyze Papers &amp; Generate Practice Set
            </>
          )}
        </button>
      </form>

      <div className="no-print">
        <AiErrorBanner error={error} onDismiss={() => setError(null)} />
      </div>

      {analyzing ? (
        <SkeletonBlock lines={7} />
      ) : !latestAnalysis ? (
        <EmptyState
          icon={<FileSearch className="h-6 w-6" />}
          title="No paper analysis generated yet"
          description="Upload past question papers above to see topic recurrence charts, weightage trends, and a practice paper."
        />
      ) : (
        <div className="print-only-container space-y-6">
          {/* Honest Non-Guarantee Disclaimer */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>{latestAnalysis.disclaimer}</p>
          </div>

          {/* Topic Weightage Chart + Trends */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="sv-card p-5 lg:col-span-7">
              <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-white">
                Recurring Topic Weightage (%)
              </h2>
              <p className="mb-4 text-xs text-slate-500">{latestAnalysis.summary}</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={latestAnalysis.recurringTopics}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="weightagePercent"
                      name="Weightage %"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="sv-card space-y-4 p-5 lg:col-span-5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Observed Exam Trends
              </h2>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {latestAnalysis.examTrends.map((tr, i) => (
                  <li key={i} className="flex items-start gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-navy-950">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    <span>{tr}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Topic Breakdown
                </p>
                {latestAnalysis.recurringTopics.map((rt, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                    <div className="flex justify-between font-semibold">
                      <span>{rt.topic}</span>
                      <span className="text-brand-600 dark:text-brand-400">
                        {rt.frequencyCount}x • ~{rt.weightagePercent}%
                      </span>
                    </div>
                    {rt.samplePattern && (
                      <p className="mt-1 text-[11px] text-slate-500">{rt.samplePattern}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Generated Practice Paper */}
          <div className="sv-card p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Pattern-Aligned Practice Paper: {latestAnalysis.examTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  {latestAnalysis.practicePaper.length} practice questions • Click any marking hint to check expected points
                </p>
              </div>
              <div className="no-print flex gap-2">
                <button type="button" onClick={exportPracticePaper} className="sv-btn-secondary">
                  <Download className="h-3.5 w-3.5" />
                  Export .MD
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="sv-btn-secondary"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print PDF
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {latestAnalysis.practicePaper.map((q) => (
                <div
                  key={q.number}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-navy-950/60"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Q{q.number}. {q.question}
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                      <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                        {q.topic}
                      </span>
                      <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {q.marks} Marks
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setShowHints((prev) => ({ ...prev, [q.number]: !prev[q.number] }))
                    }
                    className="no-print mt-2 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                  >
                    {showHints[q.number] ? 'Hide Marking Hint' : 'Reveal Marking Hint'}
                  </button>
                  {showHints[q.number] && (
                    <p className="mt-2 rounded-lg bg-white p-2.5 text-xs text-slate-600 dark:bg-navy-900 dark:text-slate-300">
                      <strong>Expected Points:</strong> {q.markingHint}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
