import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  History,
  MessageSquare,
  Network,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';
import { ConfirmDialog, EmptyState } from '@/components/ui/Common';
import { formatDuration } from '@/lib/gamification';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { Material } from '@/types/studyverse';

export const HistoryPage: React.FC = () => {
  const { state, setActiveMaterialId, deleteMaterial, pushToast } = useStudyVerse();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'materials' | 'notes' | 'quizzes' | 'chats' | 'activity'>(
    'materials'
  );
  const [deleteTarget, setDeleteTarget] = useState<Material | null>(null);

  const q = query.trim().toLowerCase();

  const filteredMaterials = useMemo(
    () =>
      state.materials.filter(
        (m) => !q || m.title.toLowerCase().includes(q) || m.sourceType.toLowerCase().includes(q)
      ),
    [state.materials, q]
  );

  const filteredNotes = useMemo(
    () =>
      state.notes.filter(
        (n) => !q || n.chapterTitle.toLowerCase().includes(q) || n.mode.toLowerCase().includes(q)
      ),
    [state.notes, q]
  );

  const filteredQuizzes = useMemo(
    () => state.quizAttempts.filter((qa) => !q || qa.title.toLowerCase().includes(q)),
    [state.quizAttempts, q]
  );

  const filteredChats = useMemo(
    () => state.tutorThreads.filter((t) => !q || t.title.toLowerCase().includes(q)),
    [state.tutorThreads, q]
  );

  const filteredActivity = useMemo(
    () => state.activityLogs.filter((a) => !q || a.title.toLowerCase().includes(q)),
    [state.activityLogs, q]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Study History & Saved Library
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Reopen uploaded documents, notes, flashcards, tutor chats, and past quiz attempts.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter saved history..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-navy-900"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'materials', label: `Materials (${filteredMaterials.length})` },
          { id: 'notes', label: `Notes (${filteredNotes.length})` },
          { id: 'quizzes', label: `Quizzes & Exams (${filteredQuizzes.length})` },
          { id: 'chats', label: `Tutor Chats (${filteredChats.length})` },
          { id: 'activity', label: `Activity Log (${filteredActivity.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? 'bg-brand-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'materials' && (
        <div className="space-y-3">
          {filteredMaterials.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title="No matching materials"
              description="Upload documents in My Materials or adjust your search query."
            />
          ) : (
            filteredMaterials.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-navy-900 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{m.title}</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {m.sourceType.toUpperCase()} • {m.wordCount} words • Saved{' '}
                    {new Date(m.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMaterialId(m.id);
                      navigate('/notes');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMaterialId(m.id);
                      navigate('/flashcards');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMaterialId(m.id);
                      navigate('/mind-maps');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Network className="h-3.5 w-3.5" />
                    Map
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(m)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    aria-label="Delete material"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'notes' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredNotes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                setActiveMaterialId(n.materialId);
                navigate('/notes');
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-soft transition hover:border-brand-400 dark:border-slate-800 dark:bg-navy-900"
            >
              <div className="flex items-center justify-end">
                <span className="text-xs font-semibold capitalize text-brand-600 dark:text-brand-400">
                  {n.mode} mode
                </span>
              </div>
              <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                {n.chapterTitle}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs text-slate-500">{n.summary}</p>
            </button>
          ))}
        </div>
      )}

      {tab === 'quizzes' && (
        <div className="space-y-3">
          {filteredQuizzes.map((qa) => (
            <div
              key={qa.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-navy-900"
            >
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-brand-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{qa.title}</h3>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Score: {qa.score}/{qa.totalQuestions} ({qa.percentage}%) • Duration:{' '}
                  {formatDuration(qa.durationSeconds)} •{' '}
                  {new Date(qa.completedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveMaterialId(qa.materialId);
                  navigate('/analytics');
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
              >
                Inspect Breakdown
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'chats' && (
        <div className="space-y-3">
          {filteredChats.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-navy-900"
            >
              <div>
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-blue-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t.title}</h3>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {t.messages.length} messages • Updated {new Date(t.updatedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveMaterialId(t.materialId);
                  navigate('/tutor');
                }}
                className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Continue Chat
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'activity' && (
        <div className="space-y-2">
          {filteredActivity.map((act) => (
            <div
              key={act.id}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-navy-900"
            >
              <div className="flex items-center gap-2.5">
                <History className="h-4 w-4 text-slate-400" />
                <span className="font-medium text-slate-800 dark:text-slate-200">{act.title}</span>
              </div>
              <div className="flex items-center gap-3 text-slate-500">
                <span className="font-bold text-brand-600 dark:text-brand-400">
                  +{act.xpEarned} XP
                </span>
                <span>{act.date}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Saved Material?"
        description={`Delete "${deleteTarget?.title}" and its associated generated notes, flashcards, mind map, and chat history?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMaterial(deleteTarget.id);
            pushToast({ title: 'Material removed from history', variant: 'info' });
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
