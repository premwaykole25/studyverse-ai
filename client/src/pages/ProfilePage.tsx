import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  Flame,
  GraduationCap,
  Lock,
  Save,
  Target,
  Upload,
  Zap,
} from 'lucide-react';
import { BADGE_CATALOG, calculateLevel } from '@/lib/gamification';
import { useStudyVerse } from '@/store/StudyVerseContext';

const BADGE_ICONS = {
  upload: Upload,
  book: BookOpen,
  zap: Zap,
  award: Award,
  flame: Flame,
  brain: Brain,
  target: Target,
};

export const ProfilePage: React.FC = () => {
  const { state, updateProfile, pushToast } = useStudyVerse();
  const level = calculateLevel(state.profile.xp);

  const [name, setName] = useState(state.profile.name);
  const [institution, setInstitution] = useState(state.profile.institution);
  const [targetExam, setTargetExam] = useState(state.profile.targetExam);

  const knownCards = state.flashcardDecks.reduce(
    (sum, d) => sum + d.cards.filter((c) => c.status === 'known').length,
    0
  );
  const passedQuizzes = state.quizAttempts.filter((q) => q.percentage >= 70).length;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name: name.trim() || state.profile.name,
      institution: institution.trim(),
      targetExam: targetExam.trim(),
    });
    pushToast({ title: 'Profile Updated', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Student Profile & Gamification
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track earned XP, learning levels, daily streak, and achievement badges from completed study milestones.
        </p>
      </div>

      {/* Level & XP Hero */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-navy-900 via-brand-950 to-indigo-950 p-6 text-white shadow-elevated dark:border-slate-800">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-500 text-xl font-bold shadow-glow">
              {state.profile.avatarInitials}
            </div>
            <div>
              <h2 className="text-xl font-bold">{state.profile.name}</h2>
              <p className="text-xs text-indigo-200">
                {state.profile.email} • {state.profile.institution}
              </p>
              <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-200">
                <GraduationCap className="h-3.5 w-3.5" />
                Level {level.level}: {level.title}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="rounded-xl bg-white/10 px-4 py-2.5">
              <p className="text-lg font-bold">{state.profile.xp}</p>
              <p className="text-[11px] text-indigo-200">XP Points</p>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-2.5">
              <p className="text-lg font-bold">{state.profile.streakDays}d</p>
              <p className="text-[11px] text-indigo-200">Streak</p>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-2.5">
              <p className="text-lg font-bold">
                {state.profile.earnedBadges.length}/{BADGE_CATALOG.length}
              </p>
              <p className="text-[11px] text-indigo-200">Badges</p>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <div className="flex justify-between text-xs text-indigo-200">
            <span>Progress to Level {level.level + 1}</span>
            <span>
              {level.currentLevelXp} / {level.nextLevelXp} XP
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-400 to-violet-400 transition-all"
              style={{ width: `${level.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Milestones & Profile Editor */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900 lg:col-span-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit Profile</h3>
          <form onSubmit={handleSave} className="space-y-3.5">
            <div>
              <label htmlFor="profile-name" className="mb-1 block text-xs font-semibold text-slate-500">Full Name</label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label htmlFor="profile-institution" className="mb-1 block text-xs font-semibold text-slate-500">Institution</label>
              <input
                id="profile-institution"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label htmlFor="profile-goal" className="mb-1 block text-xs font-semibold text-slate-500">
                Target Exam / Goal
              </label>
              <input
                id="profile-goal"
                type="text"
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Save className="h-3.5 w-3.5" />
              Save Profile
            </button>
          </form>

          <div className="border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
            <p className="font-semibold text-slate-700 dark:text-slate-300">Study Milestones</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950">
                <p className="text-lg font-bold">{state.notes.length}</p>
                <p className="text-slate-500">Chapters Summarized</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950">
                <p className="text-lg font-bold">{knownCards}</p>
                <p className="text-slate-500">Cards Mastered</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950">
                <p className="text-lg font-bold">{passedQuizzes}</p>
                <p className="text-slate-500">Quizzes &ge;70%</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950">
                <p className="text-lg font-bold">{state.mindMaps.length}</p>
                <p className="text-slate-500">Mind Maps Built</p>
              </div>
            </div>
          </div>
        </div>

        {/* Badges */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900 lg:col-span-7">
          <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
            Achievement Badges
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {BADGE_CATALOG.map((badge) => {
              const earned = state.profile.earnedBadges.includes(badge.id);
              const Icon = BADGE_ICONS[badge.iconName];
              return (
                <div
                  key={badge.id}
                  className={`flex items-start gap-3 rounded-2xl border p-4 transition ${
                    earned
                      ? 'border-brand-300 bg-brand-50/50 dark:border-brand-800 dark:bg-brand-950/30'
                      : 'border-slate-200 bg-slate-50/60 opacity-65 dark:border-slate-800 dark:bg-navy-950'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      earned
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-200 text-slate-500 dark:bg-slate-800'
                    }`}
                  >
                    {earned ? <Icon className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{badge.name}</p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {badge.description}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-brand-600 dark:text-brand-400">
                      {earned ? 'Unlocked' : `Unlock: ${badge.requirement}`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
