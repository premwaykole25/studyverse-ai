import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  FileUp,
  Lock,
  MessageSquare,
  Mic,
  Moon,
  Network,
  PenTool,
  Sparkles,
  Sun,
  Users,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/Common';
import { useStudyVerse } from '@/store/StudyVerseContext';

const CAPABILITIES = [
  {
    icon: FileUp,
    title: 'Multi-Format Smart Import',
    desc: 'Extract real text from PDFs, PowerPoint slides, Word documents, plain text, or YouTube lecture transcripts.',
    badge: 'Ingestion',
  },
  {
    icon: Camera,
    title: 'Handwritten Notes Scanner',
    desc: 'Photograph notebook pages or whiteboards and convert handwritten formulas and notes into editable material via Vision OCR.',
    badge: 'Vision OCR',
  },
  {
    icon: Mic,
    title: 'AI Voice Teacher',
    desc: 'Talk naturally with your study tutor using voice recognition and listen to grounded spoken chapter explanations.',
    badge: 'Voice AI',
  },
  {
    icon: BookOpen,
    title: '5-Mode Smart Notes',
    desc: 'Generate Quick, Detailed, Beginner, Exam-Ready, or Last-Minute notes with editable sections and PDF export.',
    badge: 'Study Notes',
  },
  {
    icon: FileSearch,
    title: 'Previous Paper Analyzer',
    desc: 'Upload past question papers to discover recurring topic weightage and synthesize pattern-aligned practice sets.',
    badge: 'Exam Prep',
  },
  {
    icon: PenTool,
    title: 'AI Answer Evaluator',
    desc: 'Write long-form answers and get rubric-based marks, missing point alerts, and a high-scoring model rewrite.',
    badge: 'Rubric Grading',
  },
  {
    icon: Users,
    title: 'Collaborative Study Rooms',
    desc: 'Create live rooms with shareable codes, share study materials, run group quizzes, and compare leaderboards.',
    badge: 'Multiplayer',
  },
  {
    icon: Network,
    title: 'Interactive Mind Maps',
    desc: 'Explore hierarchical concept graphs with branch expand/collapse, pan & zoom, and high-res PNG export.',
    badge: 'Concept Graph',
  },
  {
    icon: Zap,
    title: 'Active-Recall Flashcards',
    desc: 'Smooth 3D flip cards with shuffle, mastery filtering, and spaced repetition progress tracking.',
    badge: 'Memory',
  },
  {
    icon: ClipboardCheck,
    title: 'Timed Mock Exam Simulator',
    desc: 'Realistic online exam interface with countdown timer, question palette, review flags, and instant analytics.',
    badge: 'Assessment',
  },
  {
    icon: MessageSquare,
    title: 'Multilingual Grounded Tutor',
    desc: 'Ask follow-up questions in English, Hindi, or Marathi with exact source section citations.',
    badge: 'EN / HI / MR',
  },
];

export const LandingPage: React.FC = () => {
  const { state, toggleTheme, serverHealth } = useStudyVerse();

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-elevated"
      >
        Skip to main content
      </a>
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-navy-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="StudyVerse AI Home">
            <BrandLogo />
          </Link>
          <nav aria-label="Primary landing navigation" className="hidden items-center gap-6 text-xs font-semibold text-slate-600 dark:text-slate-300 md:flex">
            <a href="#capabilities" className="hover:text-brand-600 dark:hover:text-brand-400">
              Platform
            </a>
            <Link to="/voice-teacher" className="hover:text-brand-600 dark:hover:text-brand-400">
              Voice Teacher
            </Link>
            <Link to="/paper-analyzer" className="hover:text-brand-600 dark:hover:text-brand-400">
              Paper Analyzer
            </Link>
            <Link to="/study-rooms" className="hover:text-brand-600 dark:hover:text-brand-400">
              Study Rooms
            </Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {state.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link
              to="/auth"
              className="hidden rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex"
            >
              Sign In
            </Link>
            <Link to="/dashboard" className="sv-btn-primary py-2 text-xs">
              Open Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
      {/* Hero Section */}
      <section className="bg-saas-grid relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="pointer-events-none absolute inset-x-0 -top-44 h-[440px] bg-gradient-to-b from-brand-500/15 via-violet-500/10 to-transparent blur-3xl dark:from-brand-500/25" />
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mx-auto max-w-3xl text-center"
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-200/90 bg-white/90 px-4 py-1.5 text-xs font-semibold text-brand-700 shadow-soft dark:border-brand-800/70 dark:bg-navy-900/90 dark:text-brand-300">
              <Sparkles className="h-3.5 w-3.5" />
              StudyVerse AI • Upload. Understand. Master.
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl">
              The AI learning engine built for{' '}
              <span className="bg-gradient-to-r from-brand-600 via-indigo-500 to-violet-500 bg-clip-text text-transparent">
                deep mastery
              </span>
            </h1>
            <p className="mt-6 text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Transform lecture PDFs, PowerPoint decks, handwritten notebook photos, and YouTube lectures
              into structured notes, interactive mind maps, spoken AI tutoring, rubric-graded answers,
              and collaborative study rooms.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link to="/workspace" className="sv-btn-primary px-6 py-3">
                Upload Study Material
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/dashboard" className="sv-btn-secondary px-6 py-3 text-sm">
                Open Dashboard
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                PDF, PPTX, DOCX, OCR &amp; YouTube
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-brand-500" />
                Server-secured Gemini AI
              </span>
              <span className="flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-violet-500" />
                Real Weakness &amp; Rubric Analytics
              </span>
            </div>
          </motion.div>

          {/* Product Architecture Showcase Card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mx-auto mt-14 max-w-5xl rounded-3xl border border-slate-200/90 bg-white/80 p-3 shadow-elevated backdrop-blur-md dark:border-slate-800 dark:bg-navy-900/90 sm:p-4"
          >
            <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-navy-950/80 md:grid-cols-4">
              {[
                {
                  step: '01 • Capture',
                  title: 'Docs, Video & OCR',
                  desc: 'PDFs, slides, YouTube & handwritten photos',
                  to: '/handwritten-scanner',
                },
                {
                  step: '02 • Understand',
                  title: 'Voice, Notes & Mind Maps',
                  desc: 'Spoken tutor, 5-mode notes & interactive graphs',
                  to: '/voice-teacher',
                },
                {
                  step: '03 • Practice',
                  title: 'Papers & Rubric Grading',
                  desc: 'Past-paper trends & AI answer evaluation',
                  to: '/answer-evaluator',
                },
                {
                  step: '04 • Master',
                  title: 'Rooms & Mock Exams',
                  desc: 'Live peer rooms, quizzes & weakness tracking',
                  to: '/study-rooms',
                },
              ].map((card) => (
                <Link
                  key={card.step}
                  to={card.to}
                  className="group rounded-xl border border-slate-200/90 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-400 dark:border-slate-800 dark:bg-navy-900"
                >
                  <span className="text-[10px] font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
                    {card.step}
                  </span>
                  <p className="mt-1.5 text-sm font-bold text-slate-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400">
                    {card.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{card.desc}</p>
                </Link>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
            Complete Academic Suite
          </span>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            All-in-one specialized AI tools in one unified workspace
          </h2>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 sm:text-base">
            Every feature is grounded in your actual uploaded study materials and persisted across sessions.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="sv-card-hover p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-400">
                    {c.badge}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{c.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {c.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 rounded-2xl border border-brand-200/80 bg-gradient-to-r from-navy-900 via-brand-950 to-indigo-950 p-6 text-white shadow-elevated sm:flex-row sm:p-8">
          <div>
            <h3 className="text-lg font-bold">Ready to build your study workspace?</h3>
            <p className="mt-1 text-sm text-indigo-200">
              {serverHealth.aiConfigured
                ? 'Google Gemini AI is active and ready. Upload notes, scan handwritten pages, or join a study room.'
                : 'Upload your documents or open your study dashboard. Configure GEMINI_API_KEY on the backend server to enable AI generation.'}
            </p>
          </div>
          <div className="flex shrink-0 gap-3">
            <Link
              to="/planner"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <CalendarDays className="h-4 w-4" />
              Study Planner
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-navy-900 hover:bg-indigo-50"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
      </main>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        StudyVerse AI — Upload. Understand. Master.
      </footer>
    </div>
  );
};
