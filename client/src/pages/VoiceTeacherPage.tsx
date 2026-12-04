import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookMarked,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AiErrorBanner, EmptyState, MaterialSelectorBar } from '@/components/ui/Common';
import { ApiClientError, sendTutorMessageApi } from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { TutorLanguage, TutorMessage, TutorMode } from '@/types/studyverse';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const VOICE_LANGUAGES: Array<{ id: TutorLanguage; label: string; speechCode: string }> = [
  { id: 'en', label: 'English', speechCode: 'en-US' },
  { id: 'hi', label: 'हिंदी (Hindi)', speechCode: 'hi-IN' },
  { id: 'mr', label: 'मराठी (Marathi)', speechCode: 'mr-IN' },
];

export const VoiceTeacherPage: React.FC = () => {
  const { state, activeMaterial, saveTutorThread, pushToast } = useStudyVerse();
  const [language, setLanguage] = useState<TutorLanguage>(state.settings.defaultTutorLanguage);
  const [mode, setMode] = useState<TutorMode>('beginner');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechRate, setSpeechRate] = useState(1);

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState('');
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef('');

  const speechSupported = useMemo(() => {
    const win = window as unknown as Record<string, unknown>;
    return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  }, []);

  const thread = useMemo(() => {
    if (!activeMaterial) return null;
    return state.tutorThreads.find((t) => t.materialId === activeMaterial.id) || null;
  }, [activeMaterial, state.tutorThreads]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const speakText = (raw: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const cleaned = raw.replace(/[#*`>_]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return;

    const utterance = new SpeechSynthesisUtterance(cleaned);
    const langCfg = VOICE_LANGUAGES.find((l) => l.id === language);
    utterance.lang = langCfg?.speechCode || 'en-US';
    utterance.rate = speechRate;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  const askVoiceTeacher = async (spokenText: string) => {
    const trimmed = spokenText.trim();
    if (!trimmed || !activeMaterial || thinking) return;

    setError(null);
    setTranscriptDraft('');
    stopSpeaking();

    const existing = thread?.messages || [];
    const userMsg: TutorMessage = {
      id: `vt-${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      language,
      mode,
      createdAt: new Date().toISOString(),
    };

    const nextThread = {
      id: thread?.id || `thread-${activeMaterial.id}`,
      materialId: activeMaterial.id,
      title: activeMaterial.title,
      messages: [...existing, userMsg],
      updatedAt: new Date().toISOString(),
    };
    saveTutorThread(nextThread);
    setThinking(true);

    try {
      const res = await sendTutorMessageApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
        message: trimmed,
        history: existing.map((m) => ({ role: m.role, content: m.content })),
        language,
        mode,
      });

      const assistantMsg: TutorMessage = {
        id: `vt-${Date.now()}-a`,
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
        ...nextThread,
        messages: [...nextThread.messages, assistantMsg],
        updatedAt: new Date().toISOString(),
      });

      if (autoSpeak) {
        speakText(res.data.answer);
      }
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'AI Voice Teacher could not respond.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setThinking(false);
    }
  };

  const toggleListening = () => {
    if (!activeMaterial) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      if (transcriptRef.current.trim()) {
        askVoiceTeacher(transcriptRef.current);
      }
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      pushToast({
        title: 'Voice Microphone Not Supported in This Browser',
        description: 'Use Chrome or Edge for mic input, or type your question below for spoken replies.',
        variant: 'warning',
      });
      return;
    }

    stopSpeaking();
    const recognition = new Ctor();
    const langCfg = VOICE_LANGUAGES.find((l) => l.id === language);
    recognition.lang = langCfg?.speechCode || 'en-US';
    recognition.interimResults = true;
    recognition.continuous = true;
    transcriptRef.current = '';
    setTranscriptDraft('');

    recognition.onresult = (event) => {
      let full = '';
      for (let i = 0; i < event.results.length; i++) {
        full += `${event.results[i][0].transcript} `;
      }
      transcriptRef.current = full.trim();
      setTranscriptDraft(transcriptRef.current);
    };

    recognition.onerror = (evt) => {
      setListening(false);
      if (evt.error !== 'no-speech' && evt.error !== 'aborted') {
        pushToast({
          title: 'Microphone Error',
          description: `Speech recognition error: ${evt.error}. Check mic permissions.`,
          variant: 'error',
        });
      }
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const quickVoicePrompts = [
    'Walk me through this chapter from start to finish.',
    'Explain the most difficult concept here with a simple analogy.',
    'Explain the key formulas or definitions step by step.',
    'Ask me an oral practice question and explain the answer.',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Voice Teacher
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Speak naturally to ask chapter questions and listen to clear, grounded audio explanations.
          </p>
        </div>
      </div>

      <MaterialSelectorBar
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Voice language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as TutorLanguage)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
            >
              {VOICE_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Teaching style"
              value={mode}
              onChange={(e) => setMode(e.target.value as TutorMode)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="beginner">Beginner Voice Mode</option>
              <option value="standard">Standard Explanation</option>
              <option value="examples">With Examples</option>
              <option value="formula">Formula Breakdown</option>
              <option value="summarize">Quick Audio Summary</option>
            </select>

            <select
              aria-label="Voice playback speed"
              value={speechRate}
              onChange={(e) => setSpeechRate(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
            >
              <option value={0.9}>0.9x Speed</option>
              <option value={1}>1.0x Speed</option>
              <option value={1.15}>1.15x Speed</option>
              <option value={1.3}>1.3x Speed</option>
            </select>

            <button
              type="button"
              onClick={() => setAutoSpeak((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                autoSpeak
                  ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-300'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              Auto-Speak {autoSpeak ? 'On' : 'Off'}
            </button>
          </div>
        }
      />

      <AiErrorBanner error={error} onDismiss={() => setError(null)} />

      {!activeMaterial ? (
        <EmptyState
          icon={<Mic className="h-6 w-6" />}
          title="No study material selected"
          description="Upload or select a study material to start a voice teaching session."
          action={
            <Link to="/workspace" className="sv-btn-primary">
              Import Material
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Interactive Voice Stage */}
          <div className="sv-card flex flex-col items-center justify-between p-6 text-center lg:col-span-5">
            <div className="w-full text-left">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                <Sparkles className="h-3 w-3" />
                Active Chapter: {activeMaterial.title}
              </span>
            </div>

            <div className="my-8 flex flex-col items-center">
              {/* Voice Orb */}
              <button
                type="button"
                onClick={toggleListening}
                disabled={thinking}
                aria-label={listening ? 'Stop listening and send question' : 'Start speaking'}
                className={`relative flex h-36 w-36 items-center justify-center rounded-full transition-all duration-300 ${
                  listening
                    ? 'scale-105 bg-gradient-to-br from-rose-500 to-violet-600 text-white shadow-[0_0_45px_rgba(244,63,94,0.45)]'
                    : speaking
                    ? 'bg-gradient-to-br from-emerald-500 to-brand-600 text-white shadow-[0_0_45px_rgba(16,185,129,0.4)]'
                    : thinking
                    ? 'bg-gradient-to-br from-indigo-600 to-violet-700 text-white opacity-80'
                    : 'bg-gradient-to-br from-brand-600 via-indigo-600 to-violet-600 text-white shadow-glow hover:scale-105'
                }`}
              >
                {(listening || speaking) && (
                  <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-20" />
                )}
                {thinking ? (
                  <Loader2 className="h-10 w-10 animate-spin" />
                ) : listening ? (
                  <MicOff className="h-10 w-10" />
                ) : speaking ? (
                  <Volume2 className="h-10 w-10" />
                ) : (
                  <Mic className="h-10 w-10" />
                )}
              </button>

              <p className="mt-5 text-sm font-bold text-slate-900 dark:text-white">
                {listening
                  ? 'Listening... Click again to send'
                  : thinking
                  ? 'Consulting your study material...'
                  : speaking
                  ? 'Speaking explanation aloud...'
                  : speechSupported
                  ? 'Tap microphone to speak a question'
                  : 'Type below — AI replies with spoken audio'}
              </p>

              {transcriptDraft && (
                <p className="mt-3 max-w-xs rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-2 text-xs text-brand-900 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
                  &ldquo;{transcriptDraft}&rdquo;
                </p>
              )}

              {speaking && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="mt-3 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                >
                  Stop Audio
                </button>
              )}
            </div>

            <div className="w-full space-y-2 text-left">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                One-Tap Voice Prompts
              </p>
              <div className="grid gap-1.5">
                {quickVoicePrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={thinking}
                    onClick={() => askVoiceTeacher(p)}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-brand-400 hover:bg-white dark:border-slate-800 dark:bg-navy-950 dark:text-slate-300"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Transcript & Audio Replay Feed */}
          <div className="sv-card flex h-[540px] flex-col overflow-hidden lg:col-span-7">
            <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Voice Session Transcript
              </h2>
              <p className="text-xs text-slate-500">
                Click &ldquo;Listen&rdquo; on any reply to replay audio at your chosen speed.
              </p>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {(!thread || thread.messages.length === 0) ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No voice conversation yet. Tap the microphone or pick a prompt on the left.
                </div>
              ) : (
                thread.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-brand-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-200'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{m.content}</div>
                      {m.role === 'assistant' && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 dark:border-slate-800">
                          <div className="flex flex-wrap items-center gap-1">
                            {m.citations?.map((c, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                              >
                                <BookMarked className="h-2.5 w-2.5" />
                                {c}
                              </span>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => speakText(m.content)}
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-soft hover:bg-slate-100 dark:bg-navy-900 dark:text-slate-200"
                          >
                            <Volume2 className="h-3 w-3 text-brand-500" />
                            Listen
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askVoiceTeacher(transcriptDraft);
              }}
              className="flex items-center gap-2 border-t border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-navy-950/60"
            >
              <input
                type="text"
                value={transcriptDraft}
                onChange={(e) => setTranscriptDraft(e.target.value)}
                placeholder="Or type a question for your AI Voice Teacher..."
                className="sv-input"
              />
              <button
                type="submit"
                disabled={!transcriptDraft.trim() || thinking}
                className="sv-btn-primary shrink-0"
              >
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
