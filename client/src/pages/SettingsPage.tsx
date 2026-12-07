import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/Common';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { TutorLanguage } from '@/types/studyverse';

export const SettingsPage: React.FC = () => {
  const {
    state,
    serverHealth,
    refreshHealth,
    updateSettings,
    resetAllData,
    pushToast,
  } = useStudyVerse();

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleExportWorkspace = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studyverse-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'Workspace Backup Downloaded', variant: 'success' });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings & Workspace Controls
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize appearance, default tutor language, workspace storage, and inspect server AI status.
        </p>
      </div>

      {/* Appearance & Preferences */}
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Study Preferences</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-theme" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Color Theme
            </label>
            <select
              id="settings-theme"
              value={state.settings.theme}
              onChange={(e) =>
                updateSettings({ theme: e.target.value as 'light' | 'dark' })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode (Deep Navy)</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-lang" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Default AI Tutor Language
            </label>
            <select
              id="settings-lang"
              value={state.settings.defaultTutorLanguage}
              onChange={(e) =>
                updateSettings({ defaultTutorLanguage: e.target.value as TutorLanguage })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिंदी)</option>
              <option value="mr">Marathi (मराठी)</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-goal" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Daily Study Goal (Minutes)
            </label>
            <input
              id="settings-goal"
              type="number"
              min={15}
              max={600}
              step={15}
              value={state.settings.dailyStudyGoalMinutes}
              onChange={(e) =>
                updateSettings({ dailyStudyGoalMinutes: Number(e.target.value) || 60 })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
        </div>
      </div>

      {/* Server AI Security Status (Read-Only, never asks for API key) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-brand-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Backend AI Service Status
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              refreshHealth();
              pushToast({ title: 'Checked server health', variant: 'info' });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Status
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-navy-950">
            <p className="text-slate-500">Backend Connection</p>
            <p className="mt-1 flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
              <Server className="h-3.5 w-3.5 text-brand-500" />
              {serverHealth.reachable ? 'Connected' : 'Unreachable'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-navy-950">
            <p className="text-slate-500">Server GEMINI_API_KEY</p>
            <p className="mt-1 flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  serverHealth.aiConfigured ? 'text-emerald-500' : 'text-amber-500'
                }`}
              />
              {serverHealth.aiConfigured ? 'Configured Privately' : 'Not Configured'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-navy-950">
            <p className="text-slate-500">Configured Model</p>
            <p className="mt-1 font-mono font-bold text-slate-900 dark:text-white">
              {serverHealth.model}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          For security, API keys are managed strictly on the Node.js server via environment variables and are never exposed or requested in the browser.
        </p>
      </div>

      {/* Workspace Storage & Backup */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-navy-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Workspace Storage & Backup
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          All uploaded materials and generated study assets persist locally in your browser&apos;s IndexedDB.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportWorkspace}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export Workspace JSON
          </button>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset All Local Data
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset StudyVerse Workspace?"
        description="This permanently clears all locally saved materials, notes, flashcards, quiz history, and XP from this browser."
        confirmLabel="Reset Workspace"
        danger
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={async () => {
          await resetAllData();
          setResetConfirmOpen(false);
        }}
      />
    </div>
  );
};
