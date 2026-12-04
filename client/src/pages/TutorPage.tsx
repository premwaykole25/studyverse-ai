import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookMarked,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AiErrorBanner,
  EmptyState,
  MaterialSelectorBar,
} from '@/components/ui/Common';
import { ApiClientError, sendTutorMessageApi } from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { TutorLanguage, TutorMessage, TutorMode, TutorThread } from '@/types/studyverse';

const LANGUAGES: Array<{ id: TutorLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी (Hindi)' },
  { id: 'mr', label: 'मराठी (Marathi)' },
];

const MODES: Array<{ id: TutorMode; label: string }> = [
  { id: 'standard', label: 'Standard Answer' },
  { id: 'beginner', label: 'Explain Like a Beginner' },
  { id: 'examples', label: 'Worked Examples' },
  { id: 'summarize', label: 'Summarize Topic' },
  { id: 'formula', label: 'Formula Step-by-Step' },
  { id: 'practice', label: 'Practice Questions' },
];

const QUICK_PROMPTS = [
  'Summarize the core concepts of this chapter.',
  'Explain the hardest concept here like I am a beginner.',
  'Walk me through the key formulas step by step.',
  'Give me 2 exam-style practice questions from this material.',
];

export const TutorPage: React.FC = () => {
  const { state, activeMaterial, saveTutorThread } = useStudyVerse();
  const [language, setLanguage] = useState<TutorLanguage>(state.settings.defaultTutorLanguage);
  const [mode, setMode] = useState<TutorMode>('standard');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );
  const [lastQuestion, setLastQuestion] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const thread: TutorThread | null = useMemo(() => {
    if (!activeMaterial) return null;
    return state.tutorThreads.find((t) => t.materialId === activeMaterial.id) || null;
  }, [activeMaterial, state.tutorThreads]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread?.messages.length, sending]);

  const sendMessage = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || !activeMaterial || sending) return;

    setError(null);
    setLastQuestion(trimmed);
    setInput('');

    const existingMessages = thread?.messages || [];
    const userMsg: TutorMessage = {
      id: `tm-${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      language,
      mode,
      createdAt: new Date().toISOString(),
    };

    const optimisticThread: TutorThread = {
      id: thread?.id || `thread-${activeMaterial.id}`,
      materialId: activeMaterial.id,
      title: activeMaterial.title,
      messages: [...existingMessages, userMsg],
      updatedAt: new Date().toISOString(),
    };
    saveTutorThread(optimisticThread);
    setSending(true);

    try {
      const res = await sendTutorMessageApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
        message: trimmed,
        history: existingMessages.map((m) => ({ role: m.role, content: m.content })),
        language,
        mode,
      });

      const assistantMsg: TutorMessage = {
        id: `tm-${Date.now()}-a`,
        role: 'assistant',
        content: res.data.answer,
        foundInMaterial: res.data.foundInMaterial,
        citations: res.data.citations,
        followUpSuggestions: res.data.followUpSuggestions,
        language,
        mode,
        createdAt: new Date().toISOString(),
      };

      saveTutorThread({
        ...optimisticThread,
        messages: [...optimisticThread.messages, assistantMsg],
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'AI Tutor failed to respond.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setSending(false);
    }
  };

  const clearThread = () => {
    if (!activeMaterial) return;
    saveTutorThread({
      id: thread?.id || `thread-${activeMaterial.id}`,
      materialId: activeMaterial.id,
      title: activeMaterial.title,
      messages: [],
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Study Tutor
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Grounded conversational tutoring in English, Hindi, or Marathi with source section citations.
        </p>
      </div>

      <MaterialSelectorBar
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Tutor response language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as TutorLanguage)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Tutor explanation mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as TutorMode)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
            >
              {MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>

            {thread && thread.messages.length > 0 && (
              <button
                type="button"
                onClick={clearThread}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Chat
              </button>
            )}
          </div>
        }
      />

      <AiErrorBanner
        error={error}
        onRetry={lastQuestion ? () => sendMessage(lastQuestion) : undefined}
        onDismiss={() => setError(null)}
      />

      {!activeMaterial ? (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="No study material selected"
          description="Upload or choose a study material so the AI Tutor can ground answers in your content."
          action={
            <Link to="/workspace" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              Import Material
            </Link>
          }
        />
      ) : (
        <div className="flex h-[calc(100vh-310px)] min-h-[460px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft dark:border-slate-800 dark:bg-navy-900">
          {/* Chat Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <Sparkles className="h-4 w-4 text-brand-500" />
              <span>Grounded in: {activeMaterial.title}</span>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {(!thread || thread.messages.length === 0) && (
              <div className="mx-auto max-w-xl py-8 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Ask anything about "{activeMaterial.title}"
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Answers prioritize retrieved sections from your material and clearly notify you if a topic is absent.
                </p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => sendMessage(qp)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-medium text-slate-700 hover:border-brand-300 hover:bg-white dark:border-slate-800 dark:bg-navy-950 dark:text-slate-300"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {thread?.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                    msg.role === 'user'
                      ? 'bg-brand-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-200'
                  }`}
                >
                  {msg.role === 'assistant' && msg.foundInMaterial === false && (
                    <div className="mb-2 flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      Not covered in uploaded study material
                    </div>
                  )}

                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                        <BookMarked className="h-3 w-3" />
                        Sources:
                      </span>
                      {msg.citations.map((c, idx) => (
                        <span
                          key={idx}
                          className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  )}

                  {msg.role === 'assistant' &&
                    msg.followUpSuggestions &&
                    msg.followUpSuggestions.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.followUpSuggestions.map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => sendMessage(s)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-brand-400 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-300"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
                  Searching material chunks & generating grounded explanation...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-navy-950/60"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask your tutor in ${LANGUAGES.find((l) => l.id === language)?.label}...`}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-navy-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
