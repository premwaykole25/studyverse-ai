import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Mail, School, Target, User } from 'lucide-react';
import { BrandLogo } from '@/components/ui/Common';
import { useStudyVerse } from '@/store/StudyVerseContext';

export const AuthPage: React.FC = () => {
  const { updateProfile, pushToast } = useStudyVerse();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [targetExam, setTargetExam] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();
    const trimmedInstitution = institution.trim();
    const trimmedGoal = targetExam.trim();

    if (mode === 'signup' && trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError('');
    const derivedName =
      trimmedName || trimmedEmail.split('@')[0].replace(/[._-]+/g, ' ').trim() || 'Student';

    updateProfile({
      name: derivedName,
      email: trimmedEmail,
      institution: trimmedInstitution || 'Independent Learner',
      targetExam: trimmedGoal || 'General Studies',
      isAuthenticated: true,
    });

    pushToast({
      title: mode === 'signup' ? 'Account Created' : 'Signed In',
      description: 'Welcome to StudyVerse AI.',
      variant: 'success',
    });
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-navy-950">
      <a
        href="#auth-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-elevated"
      >
        Skip to sign-in form
      </a>
      {/* Left Brand Column */}
      <aside
        aria-label="StudyVerse Platform Highlights"
        className="hidden w-1/2 flex-col justify-between bg-gradient-to-br from-navy-950 via-brand-950 to-indigo-950 p-12 text-white lg:flex"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-glow">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 3L3 8l9 5 9-5-9-5z" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M3 13l9 5 9-5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M7 16.5v2.5c0 1.1 2.2 2 5 2s5-.9 5-2v-2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <p className="font-heading text-lg font-bold tracking-tight">StudyVerse AI</p>
            <p className="text-xs text-indigo-200">Upload. Understand. Master.</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <p className="font-heading text-3xl font-bold leading-tight">
            Your intelligent academic workspace.
          </p>
          <p className="text-sm leading-relaxed text-indigo-200">
            Upload lecture documents, scan handwritten notes, talk to your AI Voice Teacher, evaluate written exam answers, and collaborate with peers in real time.
          </p>
          <ul className="space-y-3 text-sm text-indigo-100">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              PDF, PPTX, DOCX, Handwritten OCR &amp; YouTube import
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              AI Notes, Flashcards, Voice Teacher &amp; Mind Maps
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              Rubric Answer Evaluator, Paper Analyzer &amp; Study Rooms
            </li>
          </ul>
        </div>

        <p className="text-xs text-indigo-300">StudyVerse AI • Personal Learning Platform</p>
      </aside>

      {/* Right Form Column */}
      <main id="auth-main" tabIndex={-1} className="flex flex-1 flex-col items-center justify-center p-6 focus:outline-none sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandLogo />
          </div>

          <div className="sv-card p-6 shadow-elevated sm:p-8">
            <div className="mb-6 flex rounded-xl bg-slate-100 p-1 dark:bg-navy-950" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => {
                  setMode('signup');
                  setError('');
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-soft dark:bg-navy-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => {
                  setMode('signin');
                  setError('');
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-soft dark:bg-navy-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Sign In
              </button>
            </div>

            <h1 className="font-heading text-xl font-bold text-slate-900 dark:text-white">
              {mode === 'signup' ? 'Create your StudyVerse account' : 'Sign in to your workspace'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {mode === 'signup'
                ? 'Enter your details below to personalize your study workspace.'
                : 'Enter your email and password to continue studying.'}
            </p>

            {error && (
              <div
                id="auth-form-error"
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {mode === 'signup' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Full Name *
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        required
                        aria-required="true"
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? 'auth-form-error' : undefined}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter your full name"
                        className="sv-input pl-9"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="auth-institution"
                        className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        School / University
                      </label>
                      <div className="relative">
                        <School
                          className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-institution"
                          type="text"
                          value={institution}
                          onChange={(e) => setInstitution(e.target.value)}
                          placeholder="Your institution"
                          className="sv-input pl-9"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-goal"
                        className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Study Goal / Exam
                      </label>
                      <div className="relative">
                        <Target
                          className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-goal"
                          type="text"
                          value={targetExam}
                          onChange={(e) => setTargetExam(e.target.value)}
                          placeholder="e.g. Semester Finals"
                          className="sv-input pl-9"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Email Address *
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    aria-required="true"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'auth-form-error' : undefined}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="sv-input pl-9"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Password *
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    aria-required="true"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'auth-form-error' : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="sv-input pl-9"
                  />
                </div>
              </div>

              <button type="submit" className="sv-btn-primary w-full py-3">
                {mode === 'signup' ? 'Create Account & Start Studying' : 'Sign In to Workspace'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4 text-center dark:border-slate-800">
              <Link
                to="/overview"
                className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                Explore platform features &amp; capabilities →
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
