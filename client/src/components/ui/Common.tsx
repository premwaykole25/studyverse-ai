import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  FileText,
  RefreshCw,
  ServerCrash,
  Youtube,
} from 'lucide-react';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { Material } from '@/types/studyverse';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 via-indigo-600 to-violet-600 text-white shadow-soft">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 3L3 8l9 5 9-5-9-5z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3 13l9 5 9-5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 16.5v2.5c0 1.1 2.2 2 5 2s5-.9 5-2v-2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
    {!compact && (
      <div className="flex flex-col leading-tight">
        <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
          StudyVerse <span className="text-brand-600 dark:text-brand-400">AI</span>
        </span>
        <span className="text-[10px] font-medium tracking-wider uppercase text-slate-500 dark:text-slate-400">
          Upload. Understand. Master.
        </span>
      </div>
    )}
  </div>
);

export const AiErrorBanner: React.FC<{
  error: { code?: string; message: string; retryable?: boolean } | null;
  onRetry?: () => void;
  onDismiss?: () => void;
}> = ({ error, onRetry, onDismiss }) => {
  if (!error) return null;
  const isConfigError =
    error.code === 'MISSING_API_KEY' || error.code === 'INVALID_SERVER_API_KEY';

  return (
    <div
      role="alert"
      className={`rounded-xl border p-4 text-sm ${
        isConfigError
          ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200'
          : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700/60 dark:bg-rose-950/40 dark:text-rose-200'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          {isConfigError ? (
            <ServerCrash className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <div>
            <p className="font-semibold">
              {isConfigError ? 'Administrator Configuration Required' : 'AI Request Could Not Complete'}
            </p>
            <p className="mt-0.5 opacity-90">{error.message}</p>
            {isConfigError && (
              <p className="mt-1.5 text-xs opacity-80">
                Server administrators must configure <code className="rounded bg-black/10 px-1 py-0.5 dark:bg-white/10">GEMINI_API_KEY</code> in the backend <code className="rounded bg-black/10 px-1 py-0.5 dark:bg-white/10">.env</code> file and restart the server.
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {error.retryable && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const SkeletonBlock: React.FC<{ lines?: number }> = ({ lines = 4 }) => (
  <div className="animate-pulse space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
    <div className="h-5 w-1/3 rounded-md bg-slate-200 dark:bg-slate-800" />
    {Array.from({ length: lines }).map((_, idx) => (
      <div
        key={idx}
        className={`h-3.5 rounded-md bg-slate-200 dark:bg-slate-800 ${
          idx === lines - 1 ? 'w-2/3' : 'w-full'
        }`}
      />
    ))}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-navy-900/50">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel }) => {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated dark:border-slate-800 dark:bg-navy-900"
      >
        <h3 id="confirm-dialog-title" className="text-lg font-semibold text-slate-900 dark:text-white">
          {title}
        </h3>
        <p id="confirm-dialog-desc" className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {description}
        </p>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white ${
              danger
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-brand-600 hover:bg-brand-700'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export function getSourceIcon(type: Material['sourceType']) {
  if (type === 'youtube') return <Youtube className="h-4 w-4 text-rose-500" />;
  if (type === 'pdf') return <FileText className="h-4 w-4 text-indigo-500" />;
  return <BookOpen className="h-4 w-4 text-violet-500" />;
}

export const MaterialSelectorBar: React.FC<{
  rightSlot?: React.ReactNode;
}> = ({ rightSlot }) => {
  const { state, activeMaterial, setActiveMaterialId } = useStudyVerse();

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-navy-900 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Active Material
        </span>
        <select
          aria-label="Select study material"
          value={activeMaterial?.id || ''}
          onChange={(e) => setActiveMaterialId(e.target.value || null)}
          className="w-full max-w-md rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
        >
          {state.materials.length === 0 ? (
            <option value="">No materials uploaded yet</option>
          ) : (
            state.materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.wordCount} words)
              </option>
            ))
          )}
        </select>
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
};
