import React from 'react';
import { motion } from 'framer-motion';
import type { BuddyAnimationState, BuddyOutfitId } from '@/store/StudyBuddyContext';

export interface OutfitPalette {
  id: BuddyOutfitId;
  name: string;
  hoodie: string;
  hoodieShadow: string;
  emblem: string;
  pants: string;
  shoePrimary: string;
  headphoneGlow: string;
  backpack: string;
}

export const BUDDY_OUTFITS: Record<BuddyOutfitId, OutfitPalette> = {
  classic: {
    id: 'classic',
    name: 'Classic StudyVerse',
    hoodie: '#F8FAFC',
    hoodieShadow: '#CBD5E1',
    emblem: '#4F46E5',
    pants: '#1E293B',
    shoePrimary: '#2563EB',
    headphoneGlow: '#38BDF8',
    backpack: '#1E3A8A',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Scholar',
    hoodie: '#1E293B',
    hoodieShadow: '#0F172A',
    emblem: '#818CF8',
    pants: '#0F172A',
    shoePrimary: '#6366F1',
    headphoneGlow: '#60A5FA',
    backpack: '#312E81',
  },
  violet: {
    id: 'violet',
    name: 'Violet Varsity',
    hoodie: '#EDE9FE',
    hoodieShadow: '#C4B5FD',
    emblem: '#6D28D9',
    pants: '#1E1B4B',
    shoePrimary: '#7C3AED',
    headphoneGlow: '#A78BFA',
    backpack: '#4C1D95',
  },
  cyber: {
    id: 'cyber',
    name: 'Cyber Focus',
    hoodie: '#0F172A',
    hoodieShadow: '#020617',
    emblem: '#22D3EE',
    pants: '#1E293B',
    shoePrimary: '#06B6D4',
    headphoneGlow: '#22D3EE',
    backpack: '#164E63',
  },
};

export const StudyBuddyMiniAvatar: React.FC<{
  outfit?: BuddyOutfitId;
  className?: string;
}> = ({ outfit = 'classic', className = 'h-9 w-9' }) => {
  const pal = BUDDY_OUTFITS[outfit] || BUDDY_OUTFITS.classic;
  return (
    <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
      {/* Headphone band */}
      <path d="M16 42 C16 20, 64 20, 64 42" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" />
      {/* Hair back */}
      <ellipse cx="40" cy="36" rx="22" ry="20" fill="#1E1B2E" />
      {/* Face */}
      <ellipse cx="40" cy="44" rx="18" ry="16" fill="#FCD5B5" />
      {/* Cheeks */}
      <ellipse cx="27" cy="48" rx="3.2" ry="1.8" fill="#F9A8B8" opacity="0.7" />
      <ellipse cx="53" cy="48" rx="3.2" ry="1.8" fill="#F9A8B8" opacity="0.7" />
      {/* Eyes */}
      <circle cx="33" cy="43" r="4.2" fill="#15193B" />
      <circle cx="47" cy="43" r="4.2" fill="#15193B" />
      <circle cx="33" cy="44" r="2.2" fill="#2563EB" />
      <circle cx="47" cy="44" r="2.2" fill="#2563EB" />
      <circle cx="34.2" cy="41.6" r="1.4" fill="#FFFFFF" />
      <circle cx="48.2" cy="41.6" r="1.4" fill="#FFFFFF" />
      {/* Smile */}
      <path d="M35 51 Q40 55 45 51" stroke="#7C2D12" strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* Spiky bangs */}
      <path
        d="M19 36 Q20 18 33 17 L30 12 L40 16 L47 10 L49 17 Q60 19 61 36 L55 29 L49 34 L42 27 L36 34 L29 28 L24 35 Z"
        fill="#1E1B2E"
      />
      {/* Headphone ear cups */}
      <rect x="11" y="36" width="9" height="16" rx="4.5" fill="#1E293B" />
      <circle cx="15.5" cy="44" r="3" stroke={pal.headphoneGlow} strokeWidth="2" />
      <rect x="60" y="36" width="9" height="16" rx="4.5" fill="#1E293B" />
      <circle cx="64.5" cy="44" r="3" stroke={pal.headphoneGlow} strokeWidth="2" />
    </svg>
  );
};

interface StudyBuddySpriteProps {
  animation: BuddyAnimationState;
  outfit: BuddyOutfitId;
  facing: 'left' | 'right';
  sizePx: number;
  eyeOffset: { dx: number; dy: number };
  animated: boolean;
}

export const StudyBuddySprite: React.FC<StudyBuddySpriteProps> = ({
  animation,
  outfit,
  facing,
  sizePx,
  eyeOffset,
  animated,
}) => {
  const pal = BUDDY_OUTFITS[outfit] || BUDDY_OUTFITS.classic;

  const isSeated =
    animation === 'sitting' || animation === 'reading' || animation === 'sleeping';
  const isSleeping = animation === 'sleeping';
  const isYawning = animation === 'yawning';
  const isWaving = animation === 'waving';
  const isThinking = animation === 'thinking';
  const isCelebrating = animation === 'celebrating';
  const isDancing = animation === 'dancing';
  const isWalking = animation === 'walking';
  const isReading = animation === 'reading';

  // Body container animation
  const bodyMotion = !animated
    ? {}
    : isWalking
    ? { y: [0, -3.5, 0, -3.5, 0] }
    : isDancing
    ? { y: [0, -6, 0, -6, 0], rotate: [-4, 4, -4] }
    : isCelebrating
    ? { y: [0, -14, 0, -10, 0], scale: [1, 1.04, 1] }
    : isSleeping
    ? { y: [0, 1.5, 0] }
    : { y: [0, -2, 0] };

  const bodyTransition = !animated
    ? { duration: 0 }
    : isWalking
    ? { duration: 0.56, repeat: Infinity, ease: 'easeInOut' as const }
    : isDancing
    ? { duration: 0.72, repeat: Infinity, ease: 'easeInOut' as const }
    : isCelebrating
    ? { duration: 0.9, repeat: Infinity, ease: 'easeOut' as const }
    : isSleeping
    ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' as const }
    : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <div
      style={{ width: sizePx, height: sizePx }}
      className="relative select-none bg-transparent"
    >
      {/* Floating Status Particles (Zzz, ?, Stars, Music Notes) */}
      {animated && isSleeping && (
        <div className="pointer-events-none absolute -right-2 -top-3 flex flex-col items-end font-heading font-extrabold text-indigo-400">
          <motion.span
            animate={{ y: [0, -12], opacity: [0, 1, 0], scale: [0.8, 1.1] }}
            transition={{ duration: 2.1, repeat: Infinity }}
            className="text-sm"
          >
            Z
          </motion.span>
          <motion.span
            animate={{ y: [0, -10], opacity: [0, 0.9, 0] }}
            transition={{ duration: 2.1, delay: 0.7, repeat: Infinity }}
            className="mr-2 text-xs"
          >
            z
          </motion.span>
        </div>
      )}

      {animated && isThinking && (
        <motion.span
          animate={{ y: [0, -5, 0], rotate: [-5, 5, -5] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="pointer-events-none absolute -right-1 -top-3 rounded-full bg-brand-600 px-1.5 py-0.5 text-xs font-extrabold text-white shadow-soft"
        >
          ?
        </motion.span>
      )}

      {animated && isCelebrating && (
        <>
          <motion.span
            animate={{ y: [0, -12, 0], opacity: [0.4, 1, 0.4], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 0.9, repeat: Infinity }}
            className="pointer-events-none absolute -left-2 top-0 text-amber-400"
          >
            ✦
          </motion.span>
          <motion.span
            animate={{ y: [0, -14, 0], opacity: [0.5, 1, 0.5], scale: [0.8, 1.25, 0.8] }}
            transition={{ duration: 0.9, delay: 0.35, repeat: Infinity }}
            className="pointer-events-none absolute -right-2 top-1 text-violet-400"
          >
            ★
          </motion.span>
        </>
      )}

      {animated && isDancing && (
        <motion.span
          animate={{ y: [0, -10, 0], x: [-2, 3, -2], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 1.1, repeat: Infinity }}
          className="pointer-events-none absolute -right-1 -top-2 text-sm font-bold text-brand-500"
        >
          ♪
        </motion.span>
      )}

      <motion.div
        animate={bodyMotion}
        transition={bodyTransition}
        style={{
          transform: facing === 'left' && !isReading && !isSleeping ? 'scaleX(-1)' : undefined,
        }}
        className="h-full w-full"
      >
        <svg
          viewBox="0 0 140 150"
          className="h-full w-full drop-shadow-[0_10px_14px_rgba(15,23,42,0.22)]"
          fill="none"
          aria-hidden="true"
        >
          {/* Ground Shadow */}
          <ellipse
            cx="70"
            cy={isSeated ? 132 : 140}
            rx={isSleeping ? 48 : 34}
            ry="6"
            fill="rgba(15,23,42,0.24)"
          />

          {isSleeping ? (
            /* ---------- SLEEPING POSE (Curled on soft StudyVerse pillow) ---------- */
            <g>
              {/* Soft Indigo Pillow */}
              <ellipse cx="64" cy="120" rx="44" ry="15" fill="#4338CA" />
              <ellipse cx="62" cy="117" rx="40" ry="12" fill="#818CF8" opacity="0.45" />
              {/* Backpack resting behind */}
              <rect x="88" y="88" width="24" height="30" rx="8" fill={pal.backpack} />
              {/* Curled Hoodie Body */}
              <ellipse cx="86" cy="112" rx="22" ry="14" fill={pal.hoodie} />
              <ellipse cx="96" cy="118" rx="14" ry="8" fill={pal.pants} />
              {/* Tilted Head resting on pillow */}
              <g transform="translate(52, 84) rotate(-14)">
                <path d="M-22 10 C-22 -18, 22 -18, 22 10" stroke="#1E293B" strokeWidth="6" />
                <ellipse cx="0" cy="4" rx="22" ry="20" fill="#1E1B2E" />
                <ellipse cx="0" cy="11" rx="19" ry="16" fill="#FCD5B5" />
                {/* Closed Peaceful Eyes */}
                <path d="M-11 11 Q-7 15 -3 11" stroke="#1E1B2E" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M3 11 Q7 15 11 11" stroke="#1E1B2E" strokeWidth="2.4" strokeLinecap="round" />
                <ellipse cx="-12" cy="16" rx="3" ry="1.8" fill="#F9A8B8" opacity="0.7" />
                <ellipse cx="12" cy="16" rx="3" ry="1.8" fill="#F9A8B8" opacity="0.7" />
                {/* Spiky bangs */}
                <path
                  d="M-21 4 Q-20 -16 -6 -17 L-9 -22 L1 -18 L8 -23 L10 -16 Q21 -14 21 4 L15 -3 L9 2 L2 -5 L-4 2 L-11 -4 L-16 3 Z"
                  fill="#1E1B2E"
                />
                {/* Headphones */}
                <rect x="-26" y="4" width="8" height="15" rx="4" fill="#1E293B" />
                <circle cx="-22" cy="11.5" r="2.8" stroke={pal.headphoneGlow} strokeWidth="2" />
                <rect x="18" y="4" width="8" height="15" rx="4" fill="#1E293B" />
                <circle cx="22" cy="11.5" r="2.8" stroke={pal.headphoneGlow} strokeWidth="2" />
              </g>
            </g>
          ) : (
            /* ---------- UPRIGHT & SEATED ARTICULATED POSES ---------- */
            <g transform={isSeated ? 'translate(0, 12)' : undefined}>
              {/* Backpack behind torso */}
              <rect x="38" y="76" width="22" height="34" rx="8" fill={pal.backpack} />
              <rect x="41" y="83" width="12" height="16" rx="4" fill="#3B82F6" opacity="0.35" />

              {/* Legs & High-Top Sneakers */}
              {isSeated ? (
                <g>
                  {/* Seated bent legs forward */}
                  <rect x="52" y="106" width="15" height="14" rx="6" fill={pal.pants} />
                  <rect x="70" y="106" width="15" height="14" rx="6" fill={pal.pants} />
                  {/* Sneakers */}
                  <rect x="49" y="114" width="18" height="11" rx="4.5" fill={pal.shoePrimary} />
                  <rect x="49" y="121" width="18" height="4" rx="2" fill="#FFFFFF" />
                  <rect x="69" y="114" width="18" height="11" rx="4.5" fill={pal.shoePrimary} />
                  <rect x="69" y="121" width="18" height="4" rx="2" fill="#FFFFFF" />
                </g>
              ) : (
                <g>
                  {/* Left Leg */}
                  <motion.g
                    animate={
                      animated && isWalking
                        ? { rotate: [-22, 22, -22] }
                        : animated && isCelebrating
                        ? { rotate: [-12, 8, -12] }
                        : { rotate: 0 }
                    }
                    transition={{ duration: 0.56, repeat: Infinity, ease: 'easeInOut' }}
                    style={{ originX: '58px', originY: '110px' }}
                  >
                    <rect x="52" y="106" width="13" height="22" rx="6" fill={pal.pants} />
                    <rect x="49" y="124" width="18" height="11" rx="4" fill={pal.shoePrimary} />
                    <rect x="49" y="131" width="18" height="4" rx="2" fill="#FFFFFF" />
                  </motion.g>

                  {/* Right Leg */}
                  <motion.g
                    animate={
                      animated && isWalking
                        ? { rotate: [22, -22, 22] }
                        : animated && isCelebrating
                        ? { rotate: [12, -8, 12] }
                        : { rotate: 0 }
                    }
                    transition={{ duration: 0.56, repeat: Infinity, ease: 'easeInOut' }}
                    style={{ originX: '78px', originY: '110px' }}
                  >
                    <rect x="72" y="106" width="13" height="22" rx="6" fill={pal.pants} />
                    <rect x="70" y="124" width="18" height="11" rx="4" fill={pal.shoePrimary} />
                    <rect x="70" y="131" width="18" height="4" rx="2" fill="#FFFFFF" />
                  </motion.g>
                </g>
              )}

              {/* Left Arm */}
              <motion.g
                animate={
                  animated && isCelebrating
                    ? { rotate: [-135, -155, -135] }
                    : animated && isDancing
                    ? { rotate: [-40, -110, -40] }
                    : animated && isWalking
                    ? { rotate: [24, -24, 24] }
                    : isYawning
                    ? { rotate: [-120, -130, -120] }
                    : { rotate: 0 }
                }
                transition={{ duration: isDancing ? 0.72 : 0.56, repeat: Infinity }}
                style={{ originX: '48px', originY: '84px' }}
              >
                <rect x="38" y="80" width="12" height="26" rx="6" fill={pal.hoodieShadow} />
                <circle cx="44" cy="107" r="5" fill="#FCD5B5" />
              </motion.g>

              {/* Hoodie Torso */}
              <rect x="46" y="75" width="46" height="36" rx="14" fill={pal.hoodie} />
              {/* Hoodie Collar & Strings */}
              <path
                d="M52 76 Q69 86 86 76"
                stroke={pal.hoodieShadow}
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
              <line x1="63" y1="81" x2="63" y2="90" stroke={pal.hoodieShadow} strokeWidth="2" strokeLinecap="round" />
              <line x1="75" y1="81" x2="75" y2="90" stroke={pal.hoodieShadow} strokeWidth="2" strokeLinecap="round" />

              {/* StudyVerse Graduation Cap Chest Logo */}
              <g transform="translate(69, 95)">
                <polygon points="0,-6 10,-1 0,4 -10,-1" fill={pal.emblem} />
                <path d="M-6 1 v4 c0 2 12 2 12 0 v-4" fill={pal.emblem} opacity="0.85" />
              </g>

              {/* Right Arm (Waving / Thinking / Celebrating / Dancing / Walking) */}
              <motion.g
                animate={
                  animated && isWaving
                    ? { rotate: [-125, -155, -125] }
                    : animated && isCelebrating
                    ? { rotate: [-135, -155, -135] }
                    : animated && isDancing
                    ? { rotate: [-110, -40, -110] }
                    : isThinking
                    ? { rotate: [-98, -104, -98] }
                    : animated && isWalking
                    ? { rotate: [-24, 24, -24] }
                    : isYawning
                    ? { rotate: [-125, -135, -125] }
                    : { rotate: 0 }
                }
                transition={{ duration: isWaving ? 0.45 : isDancing ? 0.72 : 0.56, repeat: Infinity }}
                style={{ originX: '90px', originY: '84px' }}
              >
                <rect x="88" y="80" width="12" height="26" rx="6" fill={pal.hoodie} />
                <circle cx="94" cy="107" r="5" fill="#FCD5B5" />
              </motion.g>

              {/* Open Study Book when Reading */}
              {isReading && (
                <g transform="translate(46, 94)">
                  <path d="M2 8 L23 3 L23 24 L2 28 Z" fill="#2563EB" />
                  <path d="M44 8 L23 3 L23 24 L44 28 Z" fill="#1D4ED8" />
                  <path d="M5 9 L22 5 L22 22 L5 25 Z" fill="#FFFFFF" />
                  <path d="M41 9 L24 5 L24 22 L41 25 Z" fill="#F1F5F9" />
                  <line x1="8" y1="13" x2="19" y2="11" stroke="#94A3B8" strokeWidth="1.4" />
                  <line x1="8" y1="17" x2="19" y2="15" stroke="#94A3B8" strokeWidth="1.4" />
                  <line x1="27" y1="11" x2="38" y2="13" stroke="#94A3B8" strokeWidth="1.4" />
                  <line x1="27" y1="15" x2="38" y2="17" stroke="#94A3B8" strokeWidth="1.4" />
                </g>
              )}

              {/* Head Group (subtle tilt when thinking/looking) */}
              <motion.g
                animate={
                  isThinking
                    ? { rotate: 7 }
                    : isYawning
                    ? { rotate: -5 }
                    : { rotate: 0 }
                }
                style={{ originX: '69px', originY: '72px' }}
              >
                {/* Headphone Arch */}
                <path
                  d="M36 48 C36 16, 102 16, 102 48"
                  stroke="#1E293B"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                {/* Hair Back Base */}
                <ellipse cx="69" cy="43" rx="27" ry="25" fill="#1E1B2E" />
                {/* Face */}
                <ellipse cx="69" cy="52" rx="23" ry="20" fill="#FCD5B5" />
                {/* Rosy Cheeks */}
                <ellipse cx="52" cy="57" rx="3.8" ry="2.2" fill="#F9A8B8" opacity="0.72" />
                <ellipse cx="86" cy="57" rx="3.8" ry="2.2" fill="#F9A8B8" opacity="0.72" />

                {/* Eyes */}
                {isYawning ? (
                  <>
                    <path d="M55 50 Q60 53 65 50" stroke="#1E1B2E" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M73 50 Q78 53 83 50" stroke="#1E1B2E" strokeWidth="2.4" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    {/* Left Eye with Live Cursor Tracking */}
                    <circle cx="60" cy="50" r="5.6" fill="#FFFFFF" />
                    <g
                      transform={`translate(${
                        isReading ? 0.5 : isThinking ? -1.2 : eyeOffset.dx
                      }, ${isReading ? 2 : isThinking ? -1.8 : eyeOffset.dy})`}
                    >
                      <circle cx="60" cy="50.5" r="4.6" fill="#15193B" />
                      <circle cx="60" cy="51.5" r="2.6" fill="#2563EB" />
                      <circle cx="61.6" cy="48.8" r="1.6" fill="#FFFFFF" />
                      <circle cx="58.6" cy="52.6" r="0.8" fill="#FFFFFF" />
                    </g>

                    {/* Right Eye with Live Cursor Tracking */}
                    <circle cx="78" cy="50" r="5.6" fill="#FFFFFF" />
                    <g
                      transform={`translate(${
                        isReading ? 0.5 : isThinking ? -1.2 : eyeOffset.dx
                      }, ${isReading ? 2 : isThinking ? -1.8 : eyeOffset.dy})`}
                    >
                      <circle cx="78" cy="50.5" r="4.6" fill="#15193B" />
                      <circle cx="78" cy="51.5" r="2.6" fill="#2563EB" />
                      <circle cx="79.6" cy="48.8" r="1.6" fill="#FFFFFF" />
                      <circle cx="76.6" cy="52.6" r="0.8" fill="#FFFFFF" />
                    </g>
                  </>
                )}

                {/* Mouth Expression */}
                {isYawning ? (
                  <ellipse cx="69" cy="61" rx="3.8" ry="5" fill="#9A3412" />
                ) : isCelebrating || isWaving ? (
                  <path
                    d="M63 59 Q69 66 75 59 Z"
                    fill="#9A3412"
                    stroke="#7C2D12"
                    strokeWidth="1.2"
                  />
                ) : isThinking ? (
                  <path
                    d="M65 61 Q69 59.5 73 61"
                    stroke="#7C2D12"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M64 59 Q69 63.5 74 59"
                    stroke="#7C2D12"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                )}

                {/* Fluffy Spiky Anime Hair Front */}
                <path
                  d="M42 42 Q43 18 60 17 L56 10 L69 16 L77 8 L80 17 Q95 19 96 42 L89 33 L82 40 L74 30 L67 39 L59 31 L53 39 L47 34 Z"
                  fill="#1E1B2E"
                />
                {/* Subtle Indigo Hair Highlight */}
                <path
                  d="M54 25 Q66 20 82 25"
                  stroke="#4F46E5"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.5"
                />

                {/* Glowing Over-Ear Headphones */}
                <rect x="31" y="42" width="10" height="20" rx="5" fill="#1E293B" />
                <circle
                  cx="36"
                  cy="52"
                  r="3.8"
                  fill="#0F172A"
                  stroke={pal.headphoneGlow}
                  strokeWidth="2.4"
                />
                <rect x="97" y="42" width="10" height="20" rx="5" fill="#1E293B" />
                <circle
                  cx="102"
                  cy="52"
                  r="3.8"
                  fill="#0F172A"
                  stroke={pal.headphoneGlow}
                  strokeWidth="2.4"
                />
              </motion.g>
            </g>
          )}
        </svg>
      </motion.div>
    </div>
  );
};
