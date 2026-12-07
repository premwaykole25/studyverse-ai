import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coffee,
  Headphones,
  Loader2,
  Music,
  Pause,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FOCUS_CATEGORIES, FOCUS_TRACKS, type FocusCategoryId } from '@/data/focusTracks';
import { useFocusMusic } from '@/store/FocusMusicContext';

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FloatingFocusPlayer: React.FC = () => {
  const {
    isEnabled,
    isPlaying,
    isLoadingAudio,
    audioError,
    currentTrack,
    volume,
    muted,
    expanded,
    setExpanded,
    togglePower,
    togglePlayPause,
    selectTrack,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    retryAudio,
    pomodoroMode,
    pomodoroSecondsLeft,
    pomodoroRunning,
    completedPomodoros,
    autoMusicWithPomodoro,
    pomodoroNotice,
    clearPomodoroNotice,
    setAutoMusicWithPomodoro,
    startPomodoro,
    pausePomodoro,
    resetPomodoro,
    switchPomodoroMode,
  } = useFocusMusic();

  const [tab, setTab] = useState<'music' | 'pomodoro'>('music');
  const [selectedCategory, setSelectedCategory] = useState<FocusCategoryId | 'all'>('all');

  const filteredTracks = useMemo(() => {
    if (selectedCategory === 'all') return FOCUS_TRACKS;
    return FOCUS_TRACKS.filter((t) => t.category === selectedCategory);
  }, [selectedCategory]);

  const totalSessionSec = pomodoroMode === 'focus' ? 25 * 60 : 5 * 60;
  const pomodoroProgress = Math.min(
    100,
    Math.round(((totalSessionSec - pomodoroSecondsLeft) / totalSessionSec) * 100)
  );

  return (
    <div
      className="no-print fixed bottom-3 left-3 right-[72px] z-40 flex flex-col items-end sm:bottom-5 sm:left-auto sm:right-[76px]"
      aria-label="STUDYVERSE Focus Music Player"
    >
      {/* Expanded Panel */}
      <AnimatePresence>
        {expanded && (
          <motion.section
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="mb-2.5 w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-elevated backdrop-blur-md dark:border-slate-700/80 dark:bg-navy-900/95 sm:w-[396px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-soft">
                  <Headphones className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-heading text-xs font-bold tracking-tight text-slate-900 dark:text-white">
                    STUDYVERSE Focus Music
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Royalty-free study soundscapes
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePower}
                  aria-pressed={isEnabled}
                  aria-label={isEnabled ? 'Turn Focus Music OFF' : 'Turn Focus Music ON'}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    isEnabled
                      ? 'bg-emerald-500 text-white shadow-soft hover:bg-emerald-600'
                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-navy-800 dark:text-slate-300'
                  }`}
                >
                  <Power className="h-3 w-3" aria-hidden="true" />
                  {isEnabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Collapse Focus Music player"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1 border-b border-slate-200/80 bg-slate-50/80 p-1.5 dark:border-slate-800 dark:bg-navy-950/60">
              <button
                type="button"
                onClick={() => setTab('music')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
                  tab === 'music'
                    ? 'bg-white text-slate-900 shadow-soft dark:bg-navy-800 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Music className="h-3.5 w-3.5" aria-hidden="true" />
                Soundscapes
              </button>
              <button
                type="button"
                onClick={() => setTab('pomodoro')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
                  tab === 'pomodoro'
                    ? 'bg-white text-slate-900 shadow-soft dark:bg-navy-800 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                Pomodoro ({formatClock(pomodoroSecondsLeft)})
              </button>
            </div>

            {tab === 'music' ? (
              <div className="space-y-3.5 p-4">
                {audioError && (
                  <div
                    role="alert"
                    className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{audioError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={retryAudio}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </button>
                  </div>
                )}

                {/* Now Playing Card */}
                <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-slate-50 to-indigo-50/40 p-3.5 dark:border-slate-800 dark:from-navy-950 dark:to-brand-950/30">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                        {FOCUS_CATEGORIES.find((c) => c.id === currentTrack.category)?.label}
                      </span>
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {currentTrack.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {currentTrack.subtitle} • {currentTrack.license}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={prevTrack}
                        aria-label="Previous track"
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-navy-800"
                      >
                        <SkipBack className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={togglePlayPause}
                        aria-label={isPlaying ? 'Pause focus music' : 'Play focus music'}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-soft transition hover:bg-brand-700"
                      >
                        {isLoadingAudio ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : isPlaying ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="ml-0.5 h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={nextTrack}
                        aria-label="Next track"
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-navy-800"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Volume & Mute */}
                  <div className="mt-3 flex items-center gap-2.5 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                      className="rounded-lg p-1 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-navy-800"
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="h-4 w-4 text-rose-500" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-brand-500" />
                      )}
                    </button>
                    <input
                      type="range"
                      aria-label="Focus music volume"
                      min={0}
                      max={100}
                      value={muted ? 0 : Math.round(volume * 100)}
                      onChange={(e) => setVolume(Number(e.target.value) / 100)}
                      className="h-1.5 flex-1 cursor-pointer accent-brand-600"
                    />
                    <span className="sv-tabular w-9 text-right text-[11px] font-semibold text-slate-500">
                      {muted ? '0%' : `${Math.round(volume * 100)}%`}
                    </span>
                  </div>
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      selectedCategory === 'all'
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-navy-950 dark:text-slate-400'
                    }`}
                  >
                    All
                  </button>
                  {FOCUS_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        selectedCategory === cat.id
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-navy-950 dark:text-slate-400'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  ))}
                </div>

                {/* Track List */}
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {filteredTracks.map((track) => {
                    const selected = track.id === currentTrack.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => selectTrack(track.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                          selected
                            ? 'border-brand-400 bg-brand-50/70 dark:border-brand-700 dark:bg-brand-950/40'
                            : 'border-slate-100 bg-slate-50/60 hover:border-slate-300 dark:border-slate-800 dark:bg-navy-950/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {track.title}
                          </p>
                          <p className="truncate text-[10px] text-slate-500">{track.subtitle}</p>
                        </div>
                        <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-soft dark:bg-navy-900 dark:text-slate-400">
                          {selected && isPlaying ? 'Playing' : track.durationLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Pomodoro Timer Tab */
              <div className="space-y-4 p-4">
                {pomodoroNotice && (
                  <div className="flex items-start justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{pomodoroNotice}</span>
                    </div>
                    <button
                      type="button"
                      onClick={clearPomodoroNotice}
                      aria-label="Dismiss timer notification"
                      className="text-emerald-700 dark:text-emerald-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => switchPomodoroMode('focus')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                      pomodoroMode === 'focus'
                        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                    25m Study
                  </button>
                  <button
                    type="button"
                    onClick={() => switchPomodoroMode('break')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                      pomodoroMode === 'break'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                    5m Break
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 text-center dark:border-slate-800 dark:bg-navy-950">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    {pomodoroMode === 'focus' ? 'Deep Focus Session' : 'Short Recovery Break'}
                  </p>
                  <p className="sv-tabular mt-1 font-mono text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {formatClock(pomodoroSecondsLeft)}
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pomodoroMode === 'focus' ? 'bg-brand-600' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${pomodoroProgress}%` }}
                    />
                  </div>

                  <div className="mt-4 flex items-center justify-center gap-2">
                    {pomodoroRunning ? (
                      <button
                        type="button"
                        onClick={pausePomodoro}
                        className="sv-btn-secondary px-4 py-2 text-xs"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={startPomodoro}
                        className="sv-btn-primary px-5 py-2 text-xs"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start {pomodoroMode === 'focus' ? 'Focus' : 'Break'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={resetPomodoro}
                      aria-label="Reset Pomodoro timer"
                      className="sv-btn-secondary px-3 py-2 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  </div>
                </div>

                {/* Auto Music Toggle */}
                <label
                  htmlFor="pomodoro-auto-music"
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-navy-950"
                >
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Auto-sync music with Pomodoro
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Starts music when Focus begins and pauses on Break/End
                    </p>
                  </div>
                  <input
                    id="pomodoro-auto-music"
                    type="checkbox"
                    aria-label="Auto-sync music with Pomodoro"
                    checked={autoMusicWithPomodoro}
                    onChange={(e) => setAutoMusicWithPomodoro(e.target.checked)}
                    className="h-4 w-4 rounded accent-brand-600"
                  />
                </label>

                <p className="text-center text-[11px] text-slate-500">
                  Completed focus sessions:{' '}
                  <strong className="sv-tabular text-slate-800 dark:text-slate-200">
                    {completedPomodoros}
                  </strong>
                </p>
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Compact Floating Pill Bar */}
      <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white/95 p-2 pl-3 shadow-elevated backdrop-blur-md dark:border-slate-700/80 dark:bg-navy-900/95 sm:w-auto sm:min-w-[330px]">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          aria-expanded={expanded}
          aria-label="Toggle expanded Focus Music player"
        >
          <div
            className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
              isPlaying
                ? 'bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-soft'
                : 'bg-slate-100 text-slate-600 dark:bg-navy-950 dark:text-slate-300'
            }`}
          >
            {isPlaying ? (
              <span className="flex items-end gap-0.5" aria-hidden="true">
                <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-white" />
                <span className="h-3.5 w-0.5 animate-pulse rounded-full bg-white" />
                <span className="h-2 w-0.5 animate-pulse rounded-full bg-white" />
              </span>
            ) : (
              <Headphones className="h-4 w-4" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
              {isEnabled ? currentTrack.title : 'Focus Music'}
            </p>
            <p className="sv-tabular truncate text-[10px] text-slate-500 dark:text-slate-400">
              {pomodoroRunning
                ? `${pomodoroMode === 'focus' ? 'Focus' : 'Break'} • ${formatClock(pomodoroSecondsLeft)}`
                : isPlaying
                ? 'Playing • Study Mode'
                : isEnabled
                ? 'Paused'
                : 'OFF • Tap ON to listen'}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={togglePower}
            aria-pressed={isEnabled}
            aria-label={isEnabled ? 'Turn Focus Music OFF' : 'Turn Focus Music ON'}
            className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
              isEnabled
                ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-navy-800 dark:text-slate-300'
            }`}
          >
            {isEnabled ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause music' : 'Play music'}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700"
          >
            {isLoadingAudio ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="ml-0.5 h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute music' : 'Mute music'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800"
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-500" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Collapse player' : 'Expand player'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800"
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
