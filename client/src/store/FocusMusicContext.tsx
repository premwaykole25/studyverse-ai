import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FOCUS_TRACKS, type FocusTrack } from '@/data/focusTracks';

const PREFS_STORAGE_KEY = 'studyverse_focus_music_prefs_v1';
const FOCUS_DURATION_SEC = 25 * 60;
const BREAK_DURATION_SEC = 5 * 60;

interface SavedFocusPrefs {
  selectedTrackId: string;
  volume: number;
  muted: boolean;
  autoMusicWithPomodoro: boolean;
  completedPomodoros: number;
}

function loadPrefs(): SavedFocusPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedFocusPrefs>;
      const validTrack = FOCUS_TRACKS.some((t) => t.id === parsed.selectedTrackId)
        ? (parsed.selectedTrackId as string)
        : FOCUS_TRACKS[0].id;
      return {
        selectedTrackId: validTrack,
        volume: typeof parsed.volume === 'number' ? Math.min(1, Math.max(0, parsed.volume)) : 0.65,
        muted: Boolean(parsed.muted),
        autoMusicWithPomodoro:
          typeof parsed.autoMusicWithPomodoro === 'boolean' ? parsed.autoMusicWithPomodoro : true,
        completedPomodoros:
          typeof parsed.completedPomodoros === 'number' ? parsed.completedPomodoros : 0,
      };
    }
  } catch {
    // ignore storage read error
  }
  return {
    selectedTrackId: FOCUS_TRACKS[0].id,
    volume: 0.65,
    muted: false,
    autoMusicWithPomodoro: true,
    completedPomodoros: 0,
  };
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.75);
    });
  } catch {
    // ignore audio context block
  }
}

export type PomodoroMode = 'focus' | 'break';

interface FocusMusicContextValue {
  // Audio state (OFF by default, never autoplays)
  isEnabled: boolean;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  audioError: string | null;
  currentTrack: FocusTrack;
  volume: number;
  muted: boolean;
  expanded: boolean;
  setExpanded: React.Dispatch<React.SetStateAction<boolean>>;

  // Audio actions
  togglePower: () => void;
  togglePlayPause: () => void;
  selectTrack: (trackId: string) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  retryAudio: () => void;

  // Pomodoro state & actions
  pomodoroMode: PomodoroMode;
  pomodoroSecondsLeft: number;
  pomodoroRunning: boolean;
  completedPomodoros: number;
  autoMusicWithPomodoro: boolean;
  pomodoroNotice: string | null;
  clearPomodoroNotice: () => void;
  setAutoMusicWithPomodoro: (enabled: boolean) => void;
  startPomodoro: () => void;
  pausePomodoro: () => void;
  resetPomodoro: () => void;
  switchPomodoroMode: (mode: PomodoroMode) => void;
}

const FocusMusicContext = createContext<FocusMusicContextValue | null>(null);

export const FocusMusicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadPrefs(), []);

  // Music MUST be OFF by default and never autoplay on page load
  const [isEnabled, setIsEnabled] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState(initial.selectedTrackId);
  const [volume, setVolumeState] = useState(initial.volume);
  const [muted, setMuted] = useState(initial.muted);
  const [expanded, setExpanded] = useState(false);

  // Pomodoro state
  const [pomodoroMode, setPomodoroMode] = useState<PomodoroMode>('focus');
  const [pomodoroSecondsLeft, setPomodoroSecondsLeft] = useState(FOCUS_DURATION_SEC);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [completedPomodoros, setCompletedPomodoros] = useState(initial.completedPomodoros);
  const [autoMusicWithPomodoro, setAutoMusicWithPomodoro] = useState(initial.autoMusicWithPomodoro);
  const [pomodoroNotice, setPomodoroNotice] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentTrack = useMemo(
    () => FOCUS_TRACKS.find((t) => t.id === selectedTrackId) || FOCUS_TRACKS[0],
    [selectedTrackId]
  );

  // Persist user preferences (track, volume, mute, pomodoro automation)
  useEffect(() => {
    try {
      const prefs: SavedFocusPrefs = {
        selectedTrackId,
        volume,
        muted,
        autoMusicWithPomodoro,
        completedPomodoros,
      };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage write errors
    }
  }, [selectedTrackId, volume, muted, autoMusicWithPomodoro, completedPomodoros]);

  // Create persistent single HTMLAudioElement once
  useEffect(() => {
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = initial.volume;
    audio.muted = initial.muted;

    const onWaiting = () => setIsLoadingAudio(true);
    const onCanPlay = () => {
      setIsLoadingAudio(false);
      setAudioError(null);
    };
    const onPlaying = () => {
      setIsLoadingAudio(false);
      setIsPlaying(true);
      setAudioError(null);
    };
    const onPause = () => {
      setIsPlaying(false);
    };
    const onError = () => {
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setAudioError('Unable to load this audio track. Click Retry or choose another track.');
    };

    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);

    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      audioRef.current = null;
    };
  }, [initial.muted, initial.volume]);

  // Keep volume & mute synced to audio element
  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume;
    audioRef.current.muted = muted;
  }, [volume, muted]);

  const startTrackPlayback = useCallback(async (track: FocusTrack) => {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError(null);
    setIsLoadingAudio(true);
    try {
      const targetUrl = new URL(track.src, window.location.origin).href;
      if (audio.src !== targetUrl) {
        audio.src = track.src;
        audio.load();
      }
      await audio.play();
      setIsPlaying(true);
      setIsLoadingAudio(false);
    } catch {
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setAudioError('Audio playback could not start. Click Play or Retry to begin.');
    }
  }, []);

  const stopPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    setIsPlaying(false);
    setIsLoadingAudio(false);
  }, []);

  const togglePower = useCallback(() => {
    if (isEnabled) {
      setIsEnabled(false);
      stopPlayback();
      setAudioError(null);
    } else {
      setIsEnabled(true);
      startTrackPlayback(currentTrack);
    }
  }, [isEnabled, currentTrack, startTrackPlayback, stopPlayback]);

  const togglePlayPause = useCallback(() => {
    if (!isEnabled) {
      setIsEnabled(true);
      startTrackPlayback(currentTrack);
      return;
    }
    if (isPlaying) {
      stopPlayback();
    } else {
      startTrackPlayback(currentTrack);
    }
  }, [isEnabled, isPlaying, currentTrack, startTrackPlayback, stopPlayback]);

  const selectTrack = useCallback(
    (trackId: string) => {
      const next = FOCUS_TRACKS.find((t) => t.id === trackId);
      if (!next) return;
      setSelectedTrackId(trackId);
      setAudioError(null);
      if (isEnabled) {
        startTrackPlayback(next);
      }
    },
    [isEnabled, startTrackPlayback]
  );

  const nextTrack = useCallback(() => {
    const idx = FOCUS_TRACKS.findIndex((t) => t.id === selectedTrackId);
    const next = FOCUS_TRACKS[(idx + 1) % FOCUS_TRACKS.length];
    selectTrack(next.id);
  }, [selectedTrackId, selectTrack]);

  const prevTrack = useCallback(() => {
    const idx = FOCUS_TRACKS.findIndex((t) => t.id === selectedTrackId);
    const prev = FOCUS_TRACKS[(idx - 1 + FOCUS_TRACKS.length) % FOCUS_TRACKS.length];
    selectTrack(prev.id);
  }, [selectedTrackId, selectTrack]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.min(1, Math.max(0, v));
    setVolumeState(clamped);
    if (clamped > 0 && muted) setMuted(false);
  }, [muted]);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const retryAudio = useCallback(() => {
    setIsEnabled(true);
    startTrackPlayback(currentTrack);
  }, [currentTrack, startTrackPlayback]);

  // Pomodoro countdown effect
  useEffect(() => {
    if (!pomodoroRunning) return;
    const timer = setInterval(() => {
      setPomodoroSecondsLeft((s) => {
        if (s <= 1) {
          queueMicrotask(() => {
            playGentleChime();
            if (pomodoroMode === 'focus') {
              setCompletedPomodoros((c) => c + 1);
              setPomodoroMode('break');
              setPomodoroSecondsLeft(BREAK_DURATION_SEC);
              setPomodoroRunning(false);
              setPomodoroNotice('25-minute Focus session complete! Time for a 5-minute break.');
              if (autoMusicWithPomodoro && isPlaying) {
                stopPlayback();
              }
            } else {
              setPomodoroMode('focus');
              setPomodoroSecondsLeft(FOCUS_DURATION_SEC);
              setPomodoroRunning(false);
              setPomodoroNotice('5-minute Break finished! Ready for your next 25-minute Focus block.');
            }
          });
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [
    pomodoroRunning,
    pomodoroMode,
    autoMusicWithPomodoro,
    isPlaying,
    stopPlayback,
  ]);

  const startPomodoro = useCallback(() => {
    setPomodoroNotice(null);
    setPomodoroRunning(true);
    if (autoMusicWithPomodoro && pomodoroMode === 'focus') {
      setIsEnabled(true);
      startTrackPlayback(currentTrack);
    } else if (autoMusicWithPomodoro && pomodoroMode === 'break' && isPlaying) {
      stopPlayback();
    }
  }, [autoMusicWithPomodoro, pomodoroMode, currentTrack, isPlaying, startTrackPlayback, stopPlayback]);

  const pausePomodoro = useCallback(() => {
    setPomodoroRunning(false);
    if (autoMusicWithPomodoro && isPlaying) {
      stopPlayback();
    }
  }, [autoMusicWithPomodoro, isPlaying, stopPlayback]);

  const resetPomodoro = useCallback(() => {
    setPomodoroRunning(false);
    setPomodoroNotice(null);
    setPomodoroSecondsLeft(pomodoroMode === 'focus' ? FOCUS_DURATION_SEC : BREAK_DURATION_SEC);
  }, [pomodoroMode]);

  const switchPomodoroMode = useCallback(
    (mode: PomodoroMode) => {
      setPomodoroRunning(false);
      setPomodoroNotice(null);
      setPomodoroMode(mode);
      setPomodoroSecondsLeft(mode === 'focus' ? FOCUS_DURATION_SEC : BREAK_DURATION_SEC);
      if (autoMusicWithPomodoro && mode === 'break' && isPlaying) {
        stopPlayback();
      }
    },
    [autoMusicWithPomodoro, isPlaying, stopPlayback]
  );

  const clearPomodoroNotice = useCallback(() => setPomodoroNotice(null), []);

  return (
    <FocusMusicContext.Provider
      value={{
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
      }}
    >
      {children}
    </FocusMusicContext.Provider>
  );
};

export function useFocusMusic() {
  const ctx = useContext(FocusMusicContext);
  if (!ctx) {
    throw new Error('useFocusMusic must be used inside FocusMusicProvider');
  }
  return ctx;
}
