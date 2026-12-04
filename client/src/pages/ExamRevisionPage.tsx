import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardCheck,
  FileText,
  Loader2,
  Printer,
  Sparkles,
} from 'lucide-react';
import {
  AiErrorBanner,
  EmptyState,
  MaterialSelectorBar,
  SkeletonBlock,
} from '@/components/ui/Common';
import { ApiClientError, generateRevisionSheetApi } from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { RevisionSheetRecord } from '@/types/studyverse';

export const ExamRevisionPage: React.FC = () => {
  const { state, activeMaterial, saveRevisionSheet, pushToast } = useStudyVerse();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );

  const activeSheet = useMemo(() => {
    if (!activeMaterial) return null;
    return state.revisionSheets.find((r) => r.materialId === activeMaterial.id) || null;
  }, [activeMaterial, state.revisionSheets]);

  const handleGenerate = async () => {
    if (!activeMaterial) return;
    setError(null);
    setLoading(true);
    try {
      const res = await generateRevisionSheetApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
      });

      const created: RevisionSheetRecord = {
        id: `rev-${activeMaterial.id}`,
        materialId: activeMaterial.id,
        ...res.data,
        createdAt: new Date().toISOString(),
      };
      saveRevisionSheet(created);
      pushToast({
        title: 'One-Click Revision Sheet Ready',
        description: `Built high-yield revision sheet for "${activeMaterial.title}".`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to generate revision sheet.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            One-Click Exam Revision Sheets
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            High-yield printable cheat sheets with definitions, formulas, comparisons, and exam tips.
          </p>
        </div>
        <Link
          to="/exam-simulator"
          className="inline-flex items-center gap-2 rounded-xl border border-brand-300 bg-brand-50 px-4 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-300"
        >
          <ClipboardCheck className="h-4 w-4" />
          Launch Timed Exam Simulator
        </Link>
      </div>

      <div className="no-print">
        <MaterialSelectorBar
          rightSlot={
            <div className="flex items-center gap-2">
              {activeSheet && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Export PDF
                </button>
              )}
              <button
                type="button"
                disabled={!activeMaterial || loading}
                onClick={handleGenerate}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                One-Click Revision Sheet
              </button>
            </div>
          }
        />
      </div>

      <div className="no-print">
        <AiErrorBanner error={error} onRetry={handleGenerate} onDismiss={() => setError(null)} />
      </div>

      {!activeMaterial ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No material selected"
          description="Select or upload a study material to generate a printable revision sheet."
          action={
            <Link to="/workspace" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              Import Material
            </Link>
          }
        />
      ) : loading ? (
        <SkeletonBlock lines={7} />
      ) : !activeSheet ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No revision sheet generated yet"
          description={`Generate a concise printable exam sheet for "${activeMaterial.title}" in one click.`}
          action={
            <button
              type="button"
              onClick={handleGenerate}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Generate Revision Sheet
            </button>
          }
        />
      ) : (
        <div className="print-only-container space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                {activeSheet.title}
              </h2>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Definitions */}
            {activeSheet.definitions.length > 0 && (
              <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                  Important Definitions
                </h3>
                <div className="space-y-2.5">
                  {activeSheet.definitions.map((d, i) => (
                    <div key={i} className="text-xs">
                      <span className="font-bold text-slate-900 dark:text-white">{d.term}: </span>
                      <span className="text-slate-600 dark:text-slate-300">{d.definition}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Formulas */}
            {activeSheet.formulas.length > 0 && (
              <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Key Formulas
                </h3>
                <div className="space-y-2.5">
                  {activeSheet.formulas.map((f, i) => (
                    <div key={i} className="rounded-lg bg-slate-50 p-2.5 dark:bg-navy-950">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {f.name}
                      </p>
                      <code className="mt-0.5 block font-mono text-xs font-bold text-brand-700 dark:text-brand-300">
                        {f.formula}
                      </code>
                      {f.note && <p className="mt-0.5 text-[11px] text-slate-500">{f.note}</p>}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Key Facts & Main Concepts */}
          <div className="grid gap-6 md:grid-cols-2">
            {activeSheet.keyFacts.length > 0 && (
              <section>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Important Facts
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {activeSheet.keyFacts.map((fact, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {activeSheet.mainConcepts.length > 0 && (
              <section>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                  Main Concepts
                </h3>
                <div className="space-y-2">
                  {activeSheet.mainConcepts.map((mc, i) => (
                    <div key={i} className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-navy-950">
                      <p className="font-semibold text-slate-900 dark:text-white">{mc.concept}</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-400">{mc.summary}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Important Differences Table */}
          {activeSheet.differences.length > 0 && (
            <section>
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Important Differences
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-navy-950">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Aspect</th>
                      <th className="px-3.5 py-2.5 font-semibold">
                        {activeSheet.differences[0].itemAName}
                      </th>
                      <th className="px-3.5 py-2.5 font-semibold">
                        {activeSheet.differences[0].itemBName}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {activeSheet.differences.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                          {row.aspect}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                          {row.itemA}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                          {row.itemB}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Quick Examples & Frequently Tested */}
          <div className="grid gap-6 md:grid-cols-2">
            {activeSheet.quickExamples.length > 0 && (
              <section>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Quick Examples
                </h3>
                <div className="space-y-2">
                  {activeSheet.quickExamples.map((ex, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-blue-200/60 bg-blue-50/40 p-3 text-xs dark:border-blue-900/50 dark:bg-blue-950/20"
                    >
                      <p className="font-semibold text-slate-900 dark:text-white">{ex.title}</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300">{ex.example}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeSheet.frequentlyTested.length > 0 && (
              <section>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Frequently Tested Concepts
                </h3>
                <div className="space-y-2">
                  {activeSheet.frequentlyTested.map((ft, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-rose-200/60 bg-rose-50/40 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/20"
                    >
                      <p className="font-semibold text-slate-900 dark:text-white">{ft.topic}</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300">{ft.tip}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
