import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Flame,
  Headphones,
  Loader2,
  MessageCircle,
  Move,
  Music,
  Palette,
  Send,
  Settings,
  Shirt,
  Sparkles,
  Timer,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  BUDDY_OUTFITS,
  StudyBuddyMiniAvatar,
  StudyBuddySprite,
} from '@/components/buddy/StudyBuddySprite';
import { ApiClientError, askBuddyApi } from '@/lib/api';
import { calculateLevel } from '@/lib/gamification';
import { useFocusMusic } from '@/store/FocusMusicContext';
import {
  getBuddyPixelSize,
  type BuddyAnimationState,
  type BuddyOutfitId,
  type BuddyPositionMode,
  type BuddySize,
  type BuddySpeed,
  useStudyBuddy,
} from '@/store/StudyBuddyContext';
import { useStudyVerse } from '@/store/StudyVerseContext';

interface BuddyChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  tip?: string;
}

const ANIMATION_DEMOS: Array<{ id: BuddyAnimationState; label: string }> = [
  { id: 'waving', label: 'Waving' },
  { id: 'walking', label: 'Walking' },
  { id: 'sitting', label: 'Sitting' },
  { id: 'reading', label: 'Reading' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'dancing', label: 'Dancing' },
  { id: 'celebrating', label: 'Celebrating' },
  { id: 'looking', label: 'Looking' },
  { id: 'yawning', label: 'Yawning' },
  { id: 'sleeping', label: 'Sleeping' },
];

export const StudyBuddyWidget: React.FC = () => {
  const {
    settings,
    updateSettings,
    toggleVisible,
    animation,
    setManualAnimation,
    facing,
    position,
    setDraggedPosition,
    releaseToAutoRoam,
    isPinnedByDrag,
    isTypingNearby,
    speechBubble,
    dismissBubble,
    panelOpen,
    setPanelOpen,
    activePanelTab,
    setActivePanelTab,
    cursorPos,
    effectiveAnimationsOn,
  } = useStudyBuddy();

  const { state, activeMaterial } = useStudyVerse();
  const {
    isEnabled: musicEnabled,
    isPlaying: musicPlaying,
    togglePower: toggleMusicPower,
    pomodoroRunning,
    startPomodoro,
    pausePomodoro,
    completedPomodoros,
  } = useFocusMusic();

  const [showOutfitPicker, setShowOutfitPicker] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<BuddyChatMsg[]>([
    {
      id: 'buddy-init',
      role: 'assistant',
      content:
        "Hey! I'm Study Buddy. Ask me anything about your uploaded notes, or ask for a quick study tip!",
    },
  ]);

  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const spriteSize = getBuddyPixelSize(settings.size);

  // Calculate cursor tracking eye offset (-2.2 .. +2.2 px)
  const eyeOffset = useMemo(() => {
    const centerX = position.x + spriteSize / 2;
    const centerY = position.y + spriteSize * 0.35;
    const dxRaw = cursorPos.x - centerX;
    const dyRaw = cursorPos.y - centerY;
    const dist = Math.hypot(dxRaw, dyRaw) || 1;
    const clamped = Math.min(1, dist / 240);
    return {
      dx: (dxRaw / dist) * 2.3 * clamped,
      dy: (dyRaw / dist) * 2.0 * clamped,
    };
  }, [cursorPos.x, cursorPos.y, position.x, position.y, spriteSize]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: position.x,
      startY: position.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragStartRef.current.moved = true;
      setDraggedPosition(dragStartRef.current.startX + dx, dragStartRef.current.startY + dy);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const wasDrag = dragStartRef.current.moved;
    dragStartRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore release failure
    }
    if (!wasDrag) {
      setPanelOpen((o) => !o);
    }
  };

  const sendBuddyMessage = async (textOverride?: string) => {
    const msg = (textOverride ?? chatInput).trim();
    if (!msg || chatLoading) return;

    setChatError(null);
    if (!textOverride) setChatInput('');

    const userEntry: BuddyChatMsg = {
      id: `bu-${Date.now()}`,
      role: 'user',
      content: msg,
    };
    const nextMsgs = [...chatMessages, userEntry];
    setChatMessages(nextMsgs);
    setChatLoading(true);
    setManualAnimation('thinking', 'Thinking...', 8000);

    try {
      const res = await askBuddyApi({
        message: msg,
        materialTitle: activeMaterial?.title,
        materialContent: activeMaterial?.extractedText,
        history: nextMsgs.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });

      const replyMsg: BuddyChatMsg = {
        id: `ba-${Date.now()}`,
        role: 'assistant',
        content: res.data.reply,
        tip: res.data.tip,
      };
      setChatMessages((prev) => [...prev, replyMsg]);

      const moodMap: Record<string, BuddyAnimationState> = {
        happy: 'waving',
        thinking: 'thinking',
        celebrating: 'celebrating',
        reading: 'reading',
        waving: 'waving',
      };
      setManualAnimation(moodMap[res.data.mood] || 'waving', res.data.tip || undefined, 4500);
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setChatError(apiErr?.message || 'Buddy could not reach Gemini AI right now.');
      setManualAnimation('thinking', undefined, 1500);
    } finally {
      setChatLoading(false);
    }
  };

  const levelInfo = calculateLevel(state.profile.xp);
  const avgQuizScore = useMemo(() => {
    if (state.quizAttempts.length === 0) return null;
    const sum = state.quizAttempts.reduce((acc, q) => acc + q.percentage, 0);
    return Math.round(sum / state.quizAttempts.length);
  }, [state.quizAttempts]);

  return (
    <>
      {/* Draggable / Roaming Transparent Mascot */}
      {settings.visible && (
        <div
          role="button"
          tabIndex={0}
          aria-label="Study Buddy Mascot. Click to open actions or drag to move."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setPanelOpen((o) => !o);
            }
          }}
          style={{
            transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
            transition: isPinnedByDrag ? 'none' : 'transform 120ms linear',
          }}
          className={`no-print fixed left-0 top-0 z-40 cursor-grab touch-none active:cursor-grabbing ${
            isTypingNearby ? 'pointer-events-none opacity-45' : 'opacity-100'
          }`}
        >
          {/* Non-blocking Speech Bubble */}
          <AnimatePresence>
            {speechBubble && !panelOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.94 }}
                onClick={(e) => {
                  e.stopPropagation();
                  dismissBubble();
                }}
                className="pointer-events-none absolute bottom-full left-1/2 mb-2 w-48 -translate-x-1/2 rounded-2xl border border-brand-200/90 bg-white/95 px-3 py-2 text-center text-[11px] font-semibold leading-snug text-slate-800 shadow-elevated backdrop-blur-md dark:border-brand-700/70 dark:bg-navy-900/95 dark:text-slate-100"
              >
                {speechBubble}
              </motion.div>
            )}
          </AnimatePresence>

          <StudyBuddySprite
            animation={animation}
            outfit={settings.outfit}
            facing={facing}
            sizePx={spriteSize}
            eyeOffset={eyeOffset}
            animated={effectiveAnimationsOn}
          />
        </div>
      )}

      {/* STUDY BUDDY Click Interaction Panel */}
      <AnimatePresence>
        {panelOpen && (
          <motion.aside
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            aria-label="STUDY BUDDY Control Panel"
            className="no-print fixed bottom-20 left-3 right-3 z-50 overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-elevated backdrop-blur-md dark:border-slate-700/80 dark:bg-navy-900/95 sm:left-auto sm:right-5 sm:w-[375px]"
          >
            {/* Panel Header */}
            <div className="flex items-center justify-between border-b border-slate-200/80 bg-gradient-to-r from-navy-900 via-brand-950 to-indigo-950 px-4 py-3 text-white dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
                  <StudyBuddyMiniAvatar outfit={settings.outfit} className="h-8 w-8" />
                </div>
                <div>
                  <p className="font-heading text-sm font-bold tracking-tight">STUDY BUDDY</p>
                  <p className="text-[11px] text-indigo-200">Your AI Study Companion</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Close Study Buddy panel"
                className="rounded-lg p-1.5 text-indigo-200 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Panel Tabs */}
            <div className="grid grid-cols-4 gap-1 border-b border-slate-200/80 bg-slate-50/80 p-1.5 dark:border-slate-800 dark:bg-navy-950/60">
              {[
                { id: 'actions', label: 'Actions' },
                { id: 'chat', label: 'AI Chat' },
                { id: 'progress', label: 'Progress' },
                { id: 'settings', label: 'Settings' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    setActivePanelTab(t.id as 'actions' | 'chat' | 'progress' | 'settings')
                  }
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    activePanelTab === t.id
                      ? 'bg-white text-slate-900 shadow-soft dark:bg-navy-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab Body */}
            <div className="max-h-[410px] overflow-y-auto p-4">
              {activePanelTab === 'actions' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActivePanelTab('chat')}
                      className="sv-card-hover flex items-center gap-2.5 p-3 text-left"
                    >
                      <MessageCircle className="h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Talk to Buddy
                        </p>
                        <p className="text-[10px] text-slate-500">Chat &amp; tips</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActivePanelTab('chat');
                        sendBuddyMessage(
                          activeMaterial
                            ? `Give me a quick 3-bullet breakdown of "${activeMaterial.title}".`
                            : 'Give me a practical 3-step study strategy for my next session.'
                        );
                      }}
                      className="sv-card-hover flex items-center gap-2.5 p-3 text-left"
                    >
                      <Sparkles className="h-4 w-4 shrink-0 text-violet-500" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Ask AI for help
                        </p>
                        <p className="text-[10px] text-slate-500">Gemini grounded</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (pomodoroRunning) {
                          pausePomodoro();
                        } else {
                          startPomodoro();
                          setManualAnimation('reading', 'Timer started — focus mode!', 4000);
                        }
                      }}
                      className="sv-card-hover flex items-center gap-2.5 p-3 text-left"
                    >
                      <Timer className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {pomodoroRunning ? 'Pause study timer' : 'Start study timer'}
                        </p>
                        <p className="text-[10px] text-slate-500">25m Pomodoro</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        toggleMusicPower();
                        if (!musicEnabled) {
                          setManualAnimation('dancing', 'Enjoying focus beats!', 4000);
                        }
                      }}
                      className="sv-card-hover flex items-center gap-2.5 p-3 text-left"
                    >
                      <Music className="h-4 w-4 shrink-0 text-blue-500" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {musicPlaying ? 'Stop study music' : 'Play study music'}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {musicPlaying ? 'Currently playing' : 'Focus soundscapes'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePanelTab('progress')}
                      className="sv-card-hover flex items-center gap-2.5 p-3 text-left"
                    >
                      <TrendingUp className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          My study progress
                        </p>
                        <p className="text-[10px] text-slate-500">XP, streak &amp; scores</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowOutfitPicker((v) => !v)}
                      className="sv-card-hover flex items-center gap-2.5 p-3 text-left"
                    >
                      <Shirt className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Change outfit
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {BUDDY_OUTFITS[settings.outfit].name}
                        </p>
                      </div>
                    </button>
                  </div>

                  {showOutfitPicker && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-navy-950">
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                        Select Character Outfit
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(Object.keys(BUDDY_OUTFITS) as BuddyOutfitId[]).map((oid) => {
                          const o = BUDDY_OUTFITS[oid];
                          const selected = settings.outfit === oid;
                          return (
                            <button
                              key={oid}
                              type="button"
                              onClick={() => {
                                updateSettings({ outfit: oid });
                                setManualAnimation('celebrating', `Looking sharp in ${o.name}!`, 2800);
                              }}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                                selected
                                  ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-950/60 dark:text-brand-200'
                                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-300'
                              }`}
                            >
                              <span
                                className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300"
                                style={{ backgroundColor: o.hoodie }}
                              />
                              <span className="truncate">{o.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quick Animation Preview Strip */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-navy-950">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Trigger Buddy Mood / Pose
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {ANIMATION_DEMOS.map((demo) => (
                        <button
                          key={demo.id}
                          type="button"
                          onClick={() => setManualAnimation(demo.id, undefined, 5000)}
                          className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                            animation === demo.id
                              ? 'bg-brand-600 text-white'
                              : 'bg-white text-slate-600 hover:bg-slate-200 dark:bg-navy-900 dark:text-slate-300'
                          }`}
                        >
                          {demo.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activePanelTab === 'chat' && (
                <div className="flex h-72 flex-col">
                  <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="truncate">
                      {activeMaterial
                        ? `Context: ${activeMaterial.title}`
                        : 'General Study Coaching'}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                    {chatMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                            m.role === 'user'
                              ? 'bg-brand-600 text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-200'
                          }`}
                        >
                          <p>{m.content}</p>
                          {m.tip && (
                            <p className="mt-1.5 border-t border-slate-200/70 pt-1 text-[11px] font-medium text-brand-600 dark:border-slate-800 dark:text-brand-400">
                              Tip: {m.tip}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    {chatLoading && (
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600 dark:bg-navy-950 dark:text-slate-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-500" />
                        Buddy is thinking...
                      </div>
                    )}
                    {chatError && (
                      <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                        {chatError}
                      </p>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendBuddyMessage();
                    }}
                    className="mt-2.5 flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask Buddy anything..."
                      className="sv-input min-h-[36px] py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim() || chatLoading}
                      aria-label="Send message to Study Buddy"
                      className="sv-btn-primary min-h-[36px] px-3 py-1.5"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              )}

              {activePanelTab === 'progress' && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 p-4 text-white">
                    <p className="text-xs font-medium text-indigo-100">
                      Level {levelInfo.level} • {levelInfo.title}
                    </p>
                    <p className="sv-tabular mt-1 text-2xl font-extrabold">
                      {state.profile.xp} XP
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                      <div
                        className="h-full rounded-full bg-white"
                        style={{ width: `${levelInfo.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                      <span className="flex items-center gap-1 text-slate-500">
                        <Flame className="h-3.5 w-3.5 text-orange-500" />
                        Streak
                      </span>
                      <p className="sv-tabular mt-1 text-base font-bold">
                        {state.profile.streakDays} days
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                      <span className="flex items-center gap-1 text-slate-500">
                        <BookOpen className="h-3.5 w-3.5 text-brand-500" />
                        Materials
                      </span>
                      <p className="sv-tabular mt-1 text-base font-bold">
                        {state.materials.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                      <span className="flex items-center gap-1 text-slate-500">
                        <Award className="h-3.5 w-3.5 text-emerald-500" />
                        Quiz Avg
                      </span>
                      <p className="sv-tabular mt-1 text-base font-bold">
                        {avgQuizScore !== null ? `${avgQuizScore}%` : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                      <span className="flex items-center gap-1 text-slate-500">
                        <Headphones className="h-3.5 w-3.5 text-violet-500" />
                        Pomodoros
                      </span>
                      <p className="sv-tabular mt-1 text-base font-bold">{completedPomodoros}</p>
                    </div>
                  </div>
                </div>
              )}

              {activePanelTab === 'settings' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Show Character
                    </span>
                    <button
                      type="button"
                      onClick={toggleVisible}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        settings.visible
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-200 text-slate-700 dark:bg-navy-800 dark:text-slate-300'
                      }`}
                    >
                      {settings.visible ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Animations
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateSettings({ animationsEnabled: !settings.animationsEnabled })
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        settings.animationsEnabled
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-200 text-slate-700 dark:bg-navy-800 dark:text-slate-300'
                      }`}
                    >
                      {settings.animationsEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Reaction Sounds
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        settings.soundEnabled
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-200 text-slate-700 dark:bg-navy-800 dark:text-slate-300'
                      }`}
                    >
                      {settings.soundEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Reduce Motion
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSettings({ reduceMotion: !settings.reduceMotion })}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        settings.reduceMotion
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-200 text-slate-700 dark:bg-navy-800 dark:text-slate-300'
                      }`}
                    >
                      {settings.reduceMotion ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="buddy-char-size" className="mb-1 block text-[11px] font-semibold text-slate-500">
                        Character Size
                      </label>
                      <select
                        id="buddy-char-size"
                        value={settings.size}
                        onChange={(e) => updateSettings({ size: e.target.value as BuddySize })}
                        className="sv-input min-h-[36px] py-1.5 text-xs"
                      >
                        <option value="sm">Small</option>
                        <option value="md">Medium</option>
                        <option value="lg">Large</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="buddy-move-speed" className="mb-1 block text-[11px] font-semibold text-slate-500">
                        Movement Speed
                      </label>
                      <select
                        id="buddy-move-speed"
                        value={settings.speed}
                        onChange={(e) => updateSettings({ speed: e.target.value as BuddySpeed })}
                        className="sv-input min-h-[36px] py-1.5 text-xs"
                      >
                        <option value="slow">Slow</option>
                        <option value="normal">Normal</option>
                        <option value="fast">Fast</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Character Position
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['left', 'right', 'auto'] as BuddyPositionMode[]).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => updateSettings({ positionMode: pos })}
                          className={`rounded-lg border py-1.5 text-xs font-semibold capitalize ${
                            settings.positionMode === pos
                              ? 'border-brand-500 bg-brand-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-300'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>

                  {isPinnedByDrag && (
                    <button
                      type="button"
                      onClick={releaseToAutoRoam}
                      className="sv-btn-secondary w-full py-2 text-xs"
                    >
                      <Move className="h-3.5 w-3.5" />
                      Move Me Freely (Resume Auto-Roam)
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Footer Tip */}
            <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-4 py-2 text-[10px] text-slate-500 dark:border-slate-800 dark:bg-navy-950/60">
              <span>Drag Buddy anywhere on screen</span>
              <button
                type="button"
                onClick={() => setActivePanelTab('settings')}
                className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                <Settings className="h-3 w-3" />
                Settings
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Bottom-Right Floating Circular Mascot Show / Hide Toggle Button */}
      <button
        type="button"
        onClick={toggleVisible}
        aria-pressed={settings.visible}
        aria-label={settings.visible ? 'Hide Study Buddy mascot' : 'Show Study Buddy mascot'}
        title={settings.visible ? 'Hide Study Buddy' : 'Show Study Buddy'}
        className={`no-print fixed bottom-3 right-3 z-40 flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-elevated transition hover:scale-105 sm:bottom-5 sm:right-5 ${
          settings.visible
            ? 'border-brand-400 bg-gradient-to-br from-navy-900 via-brand-950 to-indigo-900 text-white'
            : 'border-slate-300 bg-white/95 text-slate-600 opacity-85 hover:opacity-100 dark:border-slate-700 dark:bg-navy-900'
        }`}
      >
        <StudyBuddyMiniAvatar outfit={settings.outfit} className="h-9 w-9" />
        <span
          className={`absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-navy-900 ${
            settings.visible ? 'bg-emerald-500' : 'bg-slate-400'
          }`}
        />
      </button>
    </>
  );
};
