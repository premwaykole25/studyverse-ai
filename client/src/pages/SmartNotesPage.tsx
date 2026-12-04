import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Edit3,
  Loader2,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  AiErrorBanner,
  EmptyState,
  MaterialSelectorBar,
  SkeletonBlock,
} from '@/components/ui/Common';
import { ApiClientError, generateNotesApi, regenerateNoteSectionApi } from '@/lib/api';
import { triggerBuddyReaction } from '@/lib/buddyEvents';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { NotesMode, SmartNotesData } from '@/types/studyverse';

const MODES: Array<{ id: NotesMode; label: string; desc: string }> = [
  { id: 'quick', label: 'Quick Notes', desc: 'Fast bullet summary' },
  { id: 'detailed', label: 'Detailed Notes', desc: 'In-depth explanations' },
  { id: 'beginner', label: 'Beginner-Friendly', desc: 'Simple English & analogies' },
  { id: 'exam', label: 'Exam-Ready', desc: 'Definitions, formulas & Qs' },
  { id: 'last-minute', label: 'Last-Minute Revision', desc: 'High-yield cram sheet' },
];

export const SmartNotesPage: React.FC = () => {
  const { state, activeMaterial, saveNotes, pushToast } = useStudyVerse();
  const [selectedMode, setSelectedMode] = useState<NotesMode>('exam');
  const [loading, setLoading] = useState(false);
  const [regenSection, setRegenSection] = useState<string | null>(null);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);

  const currentNotes = useMemo(() => {
    if (!activeMaterial) return null;
    const matching = state.notes.filter((n) => n.materialId === activeMaterial.id);
    return matching.find((n) => n.mode === selectedMode) || matching[0] || null;
  }, [activeMaterial, state.notes, selectedMode]);

  const [draftNotes, setDraftNotes] = useState<SmartNotesData | null>(null);
  const displayed = editing && draftNotes ? draftNotes : currentNotes;

  const handleGenerate = async () => {
    if (!activeMaterial) return;
    setError(null);
    setLoading(true);
    try {
      const res = await generateNotesApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
        mode: selectedMode,
      });

      const created: SmartNotesData = {
        id: `notes-${activeMaterial.id}-${selectedMode}`,
        materialId: activeMaterial.id,
        mode: selectedMode,
        ...res.data,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      saveNotes(created);
      setEditing(false);
      triggerBuddyReaction('chapter-complete', 'Chapter notes ready! Victory dance!');
      pushToast({
        title: 'Smart Notes Generated',
        description: `Created ${selectedMode} notes for "${activeMaterial.title}".`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to generate notes.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateSection = async (
    sectionKey: keyof SmartNotesData,
    currentValue: unknown
  ) => {
    if (!activeMaterial || !displayed) return;
    setRegenSection(String(sectionKey));
    setError(null);
    try {
      const res = await regenerateNoteSectionApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
        sectionKey: String(sectionKey),
        currentValue,
      });
      const updated: SmartNotesData = {
        ...displayed,
        [sectionKey]: res.data.updatedSection,
        updatedAt: new Date().toISOString(),
      };
      saveNotes(updated);
      pushToast({
        title: 'Section Regenerated',
        description: `Updated "${String(sectionKey)}" using Gemini AI.`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to regenerate section.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setRegenSection(null);
    }
  };

  const toMarkdown = (n: SmartNotesData) => {
    const lines: string[] = [
      `# ${n.chapterTitle}`,
      `Mode: ${n.mode}`,
      '',
      '## Introduction',
      n.introduction,
      '',
      '## Topic-Wise Explanations',
      ...n.topics.flatMap((t) => [
        `### ${t.title}`,
        t.explanation,
        t.keyTakeaway ? `> Key Takeaway: ${t.keyTakeaway}` : '',
        '',
      ]),
      '## Important Definitions',
      ...n.definitions.map((d) => `- **${d.term}**: ${d.definition}`),
      '',
      '## Key Points',
      ...n.keyPoints.map((k) => `- ${k}`),
      '',
      '## Formulas',
      ...n.formulas.map((f) => `- **${f.name}**: \`${f.expression}\` — ${f.meaning}`),
      '',
      '## Summary',
      n.summary,
      '',
      '## Exam-Important Questions',
      ...n.examQuestions.map((q, i) => `${i + 1}. **${q.question}** (${q.marks})\n   ${q.answerOutline}`),
    ];
    return lines.join('\n');
  };

  const handleCopy = async () => {
    if (!displayed) return;
    await navigator.clipboard.writeText(toMarkdown(displayed));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    pushToast({ title: 'Copied Notes to Clipboard', variant: 'success' });
  };

  const handleDownload = () => {
    if (!displayed) return;
    const blob = new Blob([toMarkdown(displayed)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${displayed.chapterTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const startEdit = () => {
    if (!currentNotes) return;
    setDraftNotes(JSON.parse(JSON.stringify(currentNotes)));
    setEditing(true);
  };

  const saveEdit = () => {
    if (!draftNotes) return;
    saveNotes({ ...draftNotes, updatedAt: new Date().toISOString() });
    setEditing(false);
    pushToast({ title: 'Notes Edits Saved', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Smart Notes Generator
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Structured, exam-focused notes tailored to your uploaded material and chosen study mode.
          </p>
        </div>
      </div>

      <div className="no-print">
        <MaterialSelectorBar
          rightSlot={
            <button
              type="button"
              disabled={!activeMaterial || loading}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-soft hover:bg-brand-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate AI Notes
            </button>
          }
        />
      </div>

      {/* Mode Selector */}
      <div className="no-print grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSelectedMode(m.id)}
            className={`rounded-2xl border p-3 text-left transition ${
              selectedMode === m.id
                ? 'border-brand-500 bg-brand-50/70 shadow-soft dark:border-brand-500 dark:bg-brand-950/40'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-navy-900'
            }`}
          >
            <p className="text-xs font-bold text-slate-900 dark:text-white">{m.label}</p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{m.desc}</p>
          </button>
        ))}
      </div>

      <div className="no-print">
        <AiErrorBanner error={error} onRetry={handleGenerate} onDismiss={() => setError(null)} />
      </div>

      {!activeMaterial ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No study material selected"
          description="Upload a document or paste notes in My Materials first."
          action={
            <Link
              to="/workspace"
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Go to Content Import
            </Link>
          }
        />
      ) : loading ? (
        <SkeletonBlock lines={8} />
      ) : !displayed ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="No Smart Notes generated for this material yet"
          description={`Choose a note style above and click "Generate AI Notes" to build structured notes for "${activeMaterial.title}".`}
          action={
            <button
              type="button"
              onClick={handleGenerate}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Generate {MODES.find((m) => m.id === selectedMode)?.label}
            </button>
          }
        />
      ) : (
        <div className="print-only-container space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900 sm:p-8">
          {/* Header & Action Bar */}
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  {displayed.mode} mode
                </span>
              </div>
              {editing ? (
                <input
                  type="text"
                  value={displayed.chapterTitle}
                  onChange={(e) =>
                    setDraftNotes((d) => (d ? { ...d, chapterTitle: e.target.value } : d))
                  }
                  className="w-full rounded-xl border border-brand-400 bg-slate-50 px-3 py-1.5 text-xl font-bold dark:bg-navy-950"
                />
              ) : (
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  {displayed.chapterTitle}
                </h2>
              )}
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              {editing ? (
                <button
                  type="button"
                  onClick={saveEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download .MD
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
              >
                <Printer className="h-3.5 w-3.5" />
                Export PDF
              </button>
            </div>
          </div>

          {/* Introduction */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                Introduction
              </h3>
              <button
                type="button"
                onClick={() => handleRegenerateSection('introduction', displayed.introduction)}
                disabled={regenSection === 'introduction'}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand-600"
              >
                <RefreshCw
                  className={`h-3 w-3 ${regenSection === 'introduction' ? 'animate-spin' : ''}`}
                />
                Regenerate
              </button>
            </div>
            {editing ? (
              <textarea
                rows={3}
                value={displayed.introduction}
                onChange={(e) =>
                  setDraftNotes((d) => (d ? { ...d, introduction: e.target.value } : d))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            ) : (
              <p className="sv-reading-measure">
                {displayed.introduction}
              </p>
            )}
          </section>

          {/* Topic-Wise Explanations */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                Topic-Wise Explanations
              </h3>
              <button
                type="button"
                onClick={() => handleRegenerateSection('topics', displayed.topics)}
                disabled={regenSection === 'topics'}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand-600"
              >
                <RefreshCw
                  className={`h-3 w-3 ${regenSection === 'topics' ? 'animate-spin' : ''}`}
                />
                Regenerate
              </button>
            </div>
            <div className="grid gap-4">
              {displayed.topics.map((topic, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-navy-950/60"
                >
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    {idx + 1}. {topic.title}
                  </h4>
                  <p className="sv-reading-measure mt-2">
                    {topic.explanation}
                  </p>
                  {topic.keyTakeaway && (
                    <p className="mt-2.5 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-800 dark:bg-brand-950/60 dark:text-brand-300">
                      Key Takeaway: {topic.keyTakeaway}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Important Definitions & Key Points */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                  Important Definitions
                </h3>
                <button
                  type="button"
                  onClick={() => handleRegenerateSection('definitions', displayed.definitions)}
                  disabled={regenSection === 'definitions'}
                  className="no-print inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${regenSection === 'definitions' ? 'animate-spin' : ''}`}
                  />
                  Regenerate
                </button>
              </div>
              <dl className="space-y-2.5 text-sm">
                {displayed.definitions.map((d, idx) => (
                  <div key={idx} className="rounded-lg bg-slate-50 p-2.5 dark:bg-navy-950">
                    <dt className="font-semibold text-slate-900 dark:text-white">{d.term}</dt>
                    <dd className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {d.definition}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Key Points
                </h3>
                <button
                  type="button"
                  onClick={() => handleRegenerateSection('keyPoints', displayed.keyPoints)}
                  disabled={regenSection === 'keyPoints'}
                  className="no-print inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${regenSection === 'keyPoints' ? 'animate-spin' : ''}`}
                  />
                  Regenerate
                </button>
              </div>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {displayed.keyPoints.map((kp, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{kp}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Examples & Formulas */}
          {(displayed.examples.length > 0 || displayed.formulas.length > 0) && (
            <div className="grid gap-6 md:grid-cols-2">
              {displayed.examples.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Worked Examples
                  </h3>
                  {displayed.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-blue-200/70 bg-blue-50/40 p-3.5 text-sm dark:border-blue-900/50 dark:bg-blue-950/20"
                    >
                      <p className="font-semibold text-slate-900 dark:text-white">{ex.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {ex.detail}
                      </p>
                    </div>
                  ))}
                </section>
              )}

              {displayed.formulas.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Important Formulas
                  </h3>
                  {displayed.formulas.map((f, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20"
                    >
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {f.name}
                      </p>
                      <code className="mt-1 block rounded bg-white/80 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 dark:bg-navy-950 dark:text-amber-300">
                        {f.expression}
                      </code>
                      {f.meaning && (
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                          {f.meaning}
                        </p>
                      )}
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}

          {/* Advantages & Disadvantages */}
          {(displayed.advantagesDisadvantages.advantages.length > 0 ||
            displayed.advantagesDisadvantages.disadvantages.length > 0) && (
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Advantages / Strengths
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {displayed.advantagesDisadvantages.advantages.map((a, i) => (
                    <li key={i}>• {a}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 dark:border-rose-900/50 dark:bg-rose-950/20">
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                  Disadvantages / Limitations
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {displayed.advantagesDisadvantages.disadvantages.map((d, i) => (
                    <li key={i}>• {d}</li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {/* Summary */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-navy-950">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Summary</h3>
            {editing ? (
              <textarea
                rows={3}
                value={displayed.summary}
                onChange={(e) =>
                  setDraftNotes((d) => (d ? { ...d, summary: e.target.value } : d))
                }
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm dark:border-slate-700 dark:bg-navy-900"
              />
            ) : (
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {displayed.summary}
              </p>
            )}
          </section>

          {/* Exam Questions */}
          {displayed.examQuestions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                  Exam-Important Questions
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    handleRegenerateSection('examQuestions', displayed.examQuestions)
                  }
                  disabled={regenSection === 'examQuestions'}
                  className="no-print inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${regenSection === 'examQuestions' ? 'animate-spin' : ''}`}
                  />
                  Regenerate
                </button>
              </div>
              <div className="space-y-2.5">
                {displayed.examQuestions.map((eq, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Q{idx + 1}. {eq.question}
                      </p>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                        {eq.marks}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      <strong className="text-slate-700 dark:text-slate-300">Answer Outline:</strong>{' '}
                      {eq.answerOutline}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
