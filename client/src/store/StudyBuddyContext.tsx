import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { subscribeBuddyReactions } from '@/lib/buddyEvents';
import { useFocusMusic } from '@/store/FocusMusicContext';

export type BuddyAnimationState =
  | 'walking'
  | 'sitting'
  | 'reading'
  | 'sleeping'
  | 'thinking'
  | 'waving'
  | 'dancing'
  | 'celebrating'
  | 'looking'
  | 'yawning';

export type BuddyOutfitId = 'classic' | 'midnight' | 'violet' | 'cyber';
export type BuddySize = 'sm' | 'md' | 'lg';
export type BuddySpeed = 'slow' | 'normal' | 'fast';
export type BuddyPositionMode = 'auto' | 'left' | 'right';

export interface BuddySettings {
  visible: boolean;
  animationsEnabled: boolean;
  soundEnabled: boolean;
  size: BuddySize;
  speed: BuddySpeed;
  positionMode: BuddyPositionMode;
  reduceMotion: boolean;
  outfit: BuddyOutfitId;
}

export interface BuddyPosition {
  x: number;
  y: number;
}

const BUDDY_PREFS_KEY = 'studyverse_buddy_prefs_v1';

const DEFAULT_BUDDY_SETTINGS: BuddySettings = {
  visible: true, // Visible by default for first-time visitors
  animationsEnabled: true,
  soundEnabled: false, // Never autoplay sound
  size: 'md',
  speed: 'normal',
  positionMode: 'auto',
  reduceMotion: false,
  outfit: 'classic',
};

function loadBuddySettings(): BuddySettings {
  try {
    const raw = localStorage.getItem(BUDDY_PREFS_KEY);
    if (!raw) return DEFAULT_BUDDY_SETTINGS;
    return { ...DEFAULT_BUDDY_SETTINGS, ...(JSON.parse(raw) as Partial<BuddySettings>) };
  } catch {
    return DEFAULT_BUDDY_SETTINGS;
  }
}

export function getBuddyPixelSize(size: BuddySize): number {
  if (size === 'sm') return 74;
  if (size === 'lg') return 118;
  return 94;
}

function playBuddyChime(kind: 'pop' | 'celebrate' | 'encourage', enabled: boolean) {
  if (!enabled) return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const notes =
      kind === 'celebrate'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'encourage'
        ? [392, 440]
        : [587.33];

    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      g.gain.setValueAtTime(0.001, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.26);
    });
  } catch {
    // ignore Web Audio block
  }
}

interface StudyBuddyContextValue {
  settings: BuddySettings;
  updateSettings: (patch: Partial<BuddySettings>) => void;
  toggleVisible: () => void;

  animation: BuddyAnimationState;
  setManualAnimation: (anim: BuddyAnimationState, bubble?: string, durationMs?: number) => void;
  facing: 'left' | 'right';
  position: BuddyPosition;
  setDraggedPosition: (x: number, y: number) => void;
  releaseToAutoRoam: () => void;
  isPinnedByDrag: boolean;
  isTypingNearby: boolean;

  speechBubble: string | null;
  dismissBubble: () => void;

  panelOpen: boolean;
  setPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activePanelTab: 'actions' | 'chat' | 'progress' | 'settings';
  setActivePanelTab: React.Dispatch<
    React.SetStateAction<'actions' | 'chat' | 'progress' | 'settings'>
  >;

  cursorPos: { x: number; y: number };
  isTabActive: boolean;
  effectiveAnimationsOn: boolean;
}

const StudyBuddyContext = createContext<StudyBuddyContextValue | null>(null);

export const StudyBuddyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isPlaying: musicPlaying, pomodoroRunning, pomodoroMode } = useFocusMusic();

  const [settings, setSettings] = useState<BuddySettings>(() => loadBuddySettings());
  const [animation, setAnimation] = useState<BuddyAnimationState>('waving');
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [speechBubble, setSpeechBubble] = useState<string | null>(
    "Hello! Let's study together!"
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [activePanelTab, setActivePanelTab] = useState<
    'actions' | 'chat' | 'progress' | 'settings'
  >('actions');

  const [isPinnedByDrag, setIsPinnedByDrag] = useState(false);
  const [isTabActive, setIsTabActive] = useState(
    typeof document !== 'undefined' ? !document.hidden : true
  );
  const [isTypingNearby, setIsTypingNearby] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 400, y: 300 });
  const [osReducedMotion, setOsReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const spriteSize = getBuddyPixelSize(settings.size);

  const getInitialFloorPos = useCallback((): BuddyPosition => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    const minX = w >= 1024 ? 276 : 20;
    const safeRightMargin = w >= 640 ? 450 : 24;
    const x =
      settings.positionMode === 'left'
        ? minX
        : settings.positionMode === 'right'
        ? Math.max(minX, w - spriteSize - safeRightMargin)
        : Math.max(minX, Math.min(w - spriteSize - safeRightMargin, Math.round(w * 0.28)));
    return { x, y: Math.max(84, h - spriteSize - (w >= 640 ? 22 : 84)) };
  }, [settings.positionMode, spriteSize]);

  const [position, setPosition] = useState<BuddyPosition>(() => getInitialFloorPos());

  const reactionTimeoutRef = useRef<number | null>(null);
  const bubbleTimeoutRef = useRef<number | null>(null);
  const lastInteractionRef = useRef<number>(0);
  const reactionLockUntilRef = useRef<number>(0);

  useEffect(() => {
    const now = Date.now();
    lastInteractionRef.current = now;
    reactionLockUntilRef.current = now + 3800;
  }, []);

  // Persist buddy preferences
  useEffect(() => {
    try {
      localStorage.setItem(BUDDY_PREFS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  // OS reduced motion listener
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Pause animations when browser tab is inactive
  useEffect(() => {
    const onVis = () => setIsTabActive(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const effectiveAnimationsOn =
    settings.animationsEnabled && !settings.reduceMotion && !osReducedMotion && isTabActive;

  // Hide initial welcome bubble after 5s
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSpeechBubble((prev) => (prev === "Hello! Let's study together!" ? null : prev));
    }, 5200);
    return () => window.clearTimeout(t);
  }, []);

  const showBubble = useCallback((msg: string, ms = 4200) => {
    if (bubbleTimeoutRef.current) window.clearTimeout(bubbleTimeoutRef.current);
    setSpeechBubble(msg);
    bubbleTimeoutRef.current = window.setTimeout(() => {
      setSpeechBubble(null);
    }, ms);
  }, []);

  const setManualAnimation = useCallback(
    (anim: BuddyAnimationState, bubble?: string, durationMs = 4200) => {
      if (reactionTimeoutRef.current) window.clearTimeout(reactionTimeoutRef.current);
      setAnimation(anim);
      reactionLockUntilRef.current = Date.now() + durationMs;
      if (bubble) showBubble(bubble, durationMs);
      if (durationMs > 0) {
        reactionTimeoutRef.current = window.setTimeout(() => {
          reactionLockUntilRef.current = 0;
        }, durationMs);
      }
    },
    [showBubble]
  );

  // Track cursor, user activity, and focused form inputs so Buddy never blocks typing
  useEffect(() => {
    const markActive = () => {
      lastInteractionRef.current = Date.now();
    };
    const onMouseMove = (e: MouseEvent) => {
      markActive();
      setCursorPos({ x: e.clientX, y: e.clientY });
    };
    const onFocusIn = (e: FocusEvent) => {
      markActive();
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const isField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (isField) {
        const rect = target.getBoundingClientRect();
        const overlapX =
          position.x + spriteSize > rect.left - 16 && position.x < rect.right + 16;
        const overlapY =
          position.y + spriteSize > rect.top - 16 && position.y < rect.bottom + 16;
        setIsTypingNearby(overlapX && overlapY);
      } else {
        setIsTypingNearby(false);
      }
    };
    const onFocusOut = () => setIsTypingNearby(false);

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('click', markActive, { passive: true });
    window.addEventListener('scroll', markActive, { passive: true });
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('click', markActive);
      window.removeEventListener('scroll', markActive);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, [position.x, position.y, spriteSize]);

  // Clamp position inside visible viewport on window resize or mode change
  const clampPosition = useCallback(
    (x: number, y: number): BuddyPosition => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const minX = 12;
      const maxX = Math.max(minX, w - spriteSize - 12);
      const minY = 72;
      const maxY = Math.max(minY, h - spriteSize - 14);
      return {
        x: Math.min(maxX, Math.max(minX, x)),
        y: Math.min(maxY, Math.max(minY, y)),
      };
    },
    [spriteSize]
  );

  useEffect(() => {
    const onResize = () => setPosition((p) => clampPosition(p.x, p.y));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPosition]);

  // Reposition when user switches Left / Right / Auto in settings
  useEffect(() => {
    const id = window.setTimeout(() => {
      setIsPinnedByDrag(false);
      if (settings.positionMode === 'auto') return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const minX = w >= 1024 ? 276 : 16;
      const targetX =
        settings.positionMode === 'left'
          ? minX
          : Math.max(minX, w - spriteSize - (w >= 640 ? 450 : 24));
      const targetY = Math.max(84, h - spriteSize - 86);
      setPosition(clampPosition(targetX, targetY));
      setFacing(settings.positionMode === 'left' ? 'right' : 'left');
    }, 0);
    return () => window.clearTimeout(id);
  }, [settings.positionMode, spriteSize, clampPosition]);

  // Smart Reactions from Global Event Bus (Quizzes, Notes, Chapters, Welcome)
  useEffect(() => {
    return subscribeBuddyReactions((evt) => {
      lastInteractionRef.current = Date.now();
      switch (evt.type) {
        case 'welcome':
          setManualAnimation('waving', evt.message || "Hello! Let's study together!", 4200);
          break;
        case 'pomodoro-start':
          setManualAnimation('reading', evt.message || 'Focus time! Headphones on.', 4800);
          playBuddyChime('pop', settings.soundEnabled);
          break;
        case 'pomodoro-break':
          setManualAnimation('sitting', evt.message || 'Break time! Stretch & relax.', 5000);
          playBuddyChime('pop', settings.soundEnabled);
          break;
        case 'quiz-correct':
          setManualAnimation('celebrating', evt.message || 'Nice! Spot on!', 3200);
          playBuddyChime('celebrate', settings.soundEnabled);
          break;
        case 'quiz-wrong':
          setManualAnimation(
            'thinking',
            evt.message || "Almost there! Check the explanation — you've got this!",
            4200
          );
          playBuddyChime('encourage', settings.soundEnabled);
          break;
        case 'quiz-success':
          setManualAnimation(
            'celebrating',
            evt.message || 'Awesome quiz score! Keep crushing it!',
            5200
          );
          playBuddyChime('celebrate', settings.soundEnabled);
          break;
        case 'chapter-complete':
          setManualAnimation(
            'dancing',
            evt.message || 'Chapter complete! Victory dance!',
            5200
          );
          playBuddyChime('celebrate', settings.soundEnabled);
          break;
      }
    });
  }, [setManualAnimation, settings.soundEnabled]);

  // React to Pomodoro & Focus Music state transitions automatically
  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setTimeout(() => {
      if (pomodoroMode === 'focus') {
        setManualAnimation('reading', 'Headphones on — deep focus mode!', 4500);
      } else if (pomodoroMode === 'break') {
        setManualAnimation('sitting', 'Break time! Take a breather.', 4500);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [pomodoroRunning, pomodoroMode, setManualAnimation]);

  // Find a safe heading or card edge to sit on in Auto mode
  const findSafePerch = useCallback((): BuddyPosition | null => {
    const candidates = Array.from(document.querySelectorAll('h1, h2, .sv-card'));
    const validTargets: BuddyPosition[] = [];
    const activeEl = document.activeElement as HTMLElement | null;
    const activeRect = activeEl ? activeEl.getBoundingClientRect() : null;

    for (const el of candidates) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 220 || rect.top < 140 || rect.top > window.innerHeight - 170) continue;
      // Avoid overlapping focused input or small interactive regions
      const x = Math.min(window.innerWidth - spriteSize - 24, rect.right - spriteSize - 16);
      const y = rect.top - spriteSize + 10;
      if (x < 24 || y < 74) continue;
      if (
        activeRect &&
        x + spriteSize > activeRect.left - 12 &&
        x < activeRect.right + 12 &&
        y + spriteSize > activeRect.top - 12 &&
        y < activeRect.bottom + 12
      ) {
        continue;
      }
      validTargets.push({ x, y });
    }
    if (validTargets.length === 0) return null;
    return validTargets[Math.floor(Math.random() * validTargets.length)];
  }, [spriteSize]);

  // Autonomous Walking, Sitting on Headings/Cards, Inactivity Yawn->Sleep, & Cursor Looking Loop
  useEffect(() => {
    if (!settings.visible || !effectiveAnimationsOn) return;

    const stepMs = settings.speed === 'fast' ? 40 : settings.speed === 'slow' ? 75 : 55;
    const stepPx = settings.speed === 'fast' ? 3.2 : settings.speed === 'slow' ? 1.3 : 2.1;

    let phaseTicks = 0;
    let currentActivity: BuddyAnimationState = 'walking';

    const interval = window.setInterval(() => {
      const now = Date.now();
      const idleSec = (now - lastInteractionRef.current) / 1000;

      // Skip autonomous changes during active reaction lock or open panel
      if (panelOpen) {
        setAnimation('looking');
        return;
      }
      if (now < reactionLockUntilRef.current) return;

      // Pomodoro overrides idle roaming gently
      if (pomodoroRunning && pomodoroMode === 'focus') {
        setAnimation('reading');
        return;
      }
      if (pomodoroRunning && pomodoroMode === 'break') {
        setAnimation('sitting');
        return;
      }

      // Gradual inactivity -> Yawn -> Sleep
      if (idleSec >= 32) {
        setAnimation('sleeping');
        return;
      }
      if (idleSec >= 27) {
        setAnimation('yawning');
        return;
      }

      // If focus music is playing and user isn't dragging, occasionally dance!
      if (musicPlaying && currentActivity !== 'walking') {
        setAnimation('dancing');
      }

      if (settings.positionMode !== 'auto' || isPinnedByDrag) {
        // Stationary mode: cycle subtle idle animations (looking -> sitting -> reading -> thinking)
        phaseTicks += 1;
        if (phaseTicks % 140 === 0) {
          const idles: BuddyAnimationState[] = musicPlaying
            ? ['dancing', 'looking', 'reading']
            : ['looking', 'sitting', 'reading', 'thinking'];
          const pick = idles[Math.floor(Math.random() * idles.length)];
          setAnimation(pick);
        }
        return;
      }

      // Autonomous walking & perching across viewport
      phaseTicks += 1;

      if (currentActivity === 'walking') {
        setAnimation('walking');
        setPosition((prev) => {
          const w = window.innerWidth;
          const h = window.innerHeight;
          const minX = w >= 1024 ? 276 : 16;
          const maxX = Math.max(minX + 60, w - spriteSize - (w >= 640 ? 450 : 24));
          const floorY = Math.max(84, h - spriteSize - (w >= 640 ? 22 : 84));

          let nextX = prev.x + (facing === 'right' ? stepPx : -stepPx);
          let nextFacing = facing;

          if (nextX >= maxX) {
            nextX = maxX;
            nextFacing = 'left';
          } else if (nextX <= minX) {
            nextX = minX;
            nextFacing = 'right';
          }

          if (nextFacing !== facing) setFacing(nextFacing);

          // Smoothly return to floor height while walking
          const nextY = Math.abs(prev.y - floorY) > 3 ? prev.y + (floorY - prev.y) * 0.25 : floorY;
          return { x: nextX, y: nextY };
        });

        // Every ~7-9 seconds, pause to sit on a heading/card, read, look at cursor, or think
        if (phaseTicks >= 150) {
          phaseTicks = 0;
          const roll = Math.random();
          if (roll < 0.35) {
            const perch = findSafePerch();
            if (perch) {
              setPosition(perch);
              currentActivity = 'sitting';
              setAnimation('sitting');
              return;
            }
          }
          const choices: BuddyAnimationState[] = musicPlaying
            ? ['dancing', 'reading', 'looking']
            : ['looking', 'reading', 'thinking', 'sitting'];
          currentActivity = choices[Math.floor(Math.random() * choices.length)];
          setAnimation(currentActivity);
        }
      } else {
        // Stay in idle/perch pose for ~5 seconds then walk again
        if (phaseTicks >= 95) {
          phaseTicks = 0;
          currentActivity = 'walking';
          setAnimation('walking');
        }
      }
    }, stepMs);

    return () => window.clearInterval(interval);
  }, [
    settings.visible,
    settings.speed,
    settings.positionMode,
    effectiveAnimationsOn,
    isPinnedByDrag,
    panelOpen,
    pomodoroRunning,
    pomodoroMode,
    musicPlaying,
    facing,
    spriteSize,
    findSafePerch,
  ]);

  const updateSettings = useCallback((patch: Partial<BuddySettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleVisible = useCallback(() => {
    setSettings((prev) => {
      const nextVis = !prev.visible;
      if (nextVis) {
        lastInteractionRef.current = Date.now();
        setManualAnimation('waving', "I'm back! Ready to study?", 3200);
      } else {
        setPanelOpen(false);
      }
      return { ...prev, visible: nextVis };
    });
  }, [setManualAnimation]);

  const setDraggedPosition = useCallback(
    (x: number, y: number) => {
      lastInteractionRef.current = Date.now();
      setIsPinnedByDrag(true);
      setPosition(clampPosition(x, y));
    },
    [clampPosition]
  );

  const releaseToAutoRoam = useCallback(() => {
    setIsPinnedByDrag(false);
    setSettings((prev) => ({ ...prev, positionMode: 'auto' }));
  }, []);

  const dismissBubble = useCallback(() => setSpeechBubble(null), []);

  const value = useMemo(
    () => ({
      settings,
      updateSettings,
      toggleVisible,
      animation: effectiveAnimationsOn ? animation : 'sitting',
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
      isTabActive,
      effectiveAnimationsOn,
    }),
    [
      settings,
      updateSettings,
      toggleVisible,
      effectiveAnimationsOn,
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
      activePanelTab,
      cursorPos,
      isTabActive,
    ]
  );

  return <StudyBuddyContext.Provider value={value}>{children}</StudyBuddyContext.Provider>;
};

export function useStudyBuddy() {
  const ctx = useContext(StudyBuddyContext);
  if (!ctx) {
    throw new Error('useStudyBuddy must be used inside StudyBuddyProvider');
  }
  return ctx;
}
