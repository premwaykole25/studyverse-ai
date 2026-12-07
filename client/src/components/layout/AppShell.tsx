import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileSearch,
  FileText,
  Flame,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/Common';
import { calculateLevel } from '@/lib/gamification';
import { useStudyVerse } from '@/store/StudyVerseContext';

interface NavItem {
  label: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  badge?: string;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Overview',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'My Materials', to: '/workspace', icon: FolderOpen },
      { label: 'Handwritten OCR', to: '/handwritten-scanner', icon: Camera, badge: 'OCR' },
    ],
  },
  {
    heading: 'AI Studio',
    items: [
      { label: 'AI Notes', to: '/notes', icon: BookOpen },
      { label: 'Flashcards', to: '/flashcards', icon: Zap },
      { label: 'Quiz Generator', to: '/quiz', icon: HelpCircle },
      { label: 'AI Tutor Chat', to: '/tutor', icon: MessageSquare },
      { label: 'AI Voice Teacher', to: '/voice-teacher', icon: Mic, badge: 'Voice' },
      { label: 'Mind Maps', to: '/mind-maps', icon: Network },
    ],
  },
  {
    heading: 'Exam & Collab',
    items: [
      { label: 'Exam Revision', to: '/revision', icon: FileText },
      { label: 'Exam Simulator', to: '/exam-simulator', icon: ClipboardCheck },
      { label: 'Paper Analyzer', to: '/paper-analyzer', icon: FileSearch },
      { label: 'Answer Evaluator', to: '/answer-evaluator', icon: PenTool },
      { label: 'Study Rooms', to: '/study-rooms', icon: Users, badge: 'Live' },
      { label: 'Study Planner', to: '/planner', icon: CalendarDays },
    ],
  },
  {
    heading: 'Progress',
    items: [
      { label: 'Analytics', to: '/analytics', icon: BarChart3 },
      { label: 'History', to: '/history', icon: History },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
];

interface SidebarNavContentProps {
  collapsed: boolean;
  setCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>;
  levelInfo: ReturnType<typeof calculateLevel>;
  xp: number;
  streakDays: number;
  isMobile?: boolean;
}

const SidebarNavContent: React.FC<SidebarNavContentProps> = ({
  collapsed,
  setCollapsed,
  setMobileOpen,
  levelInfo,
  xp,
  streakDays,
  isMobile = false,
}) => (
  <div className="flex h-full flex-col justify-between">
    <div>
      <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-4 dark:border-slate-800/80">
        <Link to="/dashboard" className="flex items-center">
          <BrandLogo compact={collapsed && !isMobile} />
        </Link>
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="space-y-4 p-3" aria-label="Primary Sidebar Navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">
                {group.heading}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-soft'
                          : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
                      } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          {(!collapsed || isMobile) && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>
                        {(!collapsed || isMobile) && item.badge && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>

    {(!collapsed || isMobile) && (
      <div className="m-3 rounded-2xl border border-slate-200/90 bg-slate-50/90 p-3.5 dark:border-slate-800 dark:bg-navy-950/70">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-brand-600 dark:text-brand-400">
            <GraduationCap className="h-4 w-4" />
            Lv.{levelInfo.level} {levelInfo.title}
          </span>
          <span className="text-slate-500 dark:text-slate-400">{xp} XP</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-600 to-violet-500 transition-all"
            style={{ width: `${levelInfo.progressPercent}%` }}
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <Flame className="h-3.5 w-3.5 text-orange-500" />
            {streakDays}d streak
          </span>
          <Link to="/profile" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            View badges
          </Link>
        </div>
      </div>
    )}
  </div>
);

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activeMaterial,
    serverHealth,
    toggleTheme,
    markNotificationsRead,
    signOut,
    setActiveMaterialId,
    toasts,
    dismissToast,
  } = useStudyVerse();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const levelInfo = calculateLevel(state.profile.xp);
  const unreadCount = state.notifications.filter((n) => !n.read).length;

  const [prevPathname, setPrevPathname] = useState(location.pathname);
  if (location.pathname !== prevPathname) {
    setPrevPathname(location.pathname);
    setMobileOpen(false);
    setNotifOpen(false);
    setProfileMenuOpen(false);
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      kind: string;
      title: string;
      subtitle: string;
      route: string;
      materialId?: string;
    }> = [];

    for (const m of state.materials) {
      if (m.title.toLowerCase().includes(q) || m.extractedText.toLowerCase().includes(q)) {
        results.push({
          id: m.id,
          kind: 'Material',
          title: m.title,
          subtitle: `${m.sourceType.toUpperCase()} • ${m.wordCount} words`,
          route: '/workspace',
          materialId: m.id,
        });
      }
    }
    for (const n of state.notes) {
      if (n.chapterTitle.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q)) {
        results.push({
          id: n.id,
          kind: 'Smart Notes',
          title: n.chapterTitle,
          subtitle: `${n.mode} mode`,
          route: '/notes',
          materialId: n.materialId,
        });
      }
    }
    for (const d of state.flashcardDecks) {
      if (d.title.toLowerCase().includes(q)) {
        results.push({
          id: d.id,
          kind: 'Flashcards',
          title: d.title,
          subtitle: `${d.cards.length} cards`,
          route: '/flashcards',
          materialId: d.materialId,
        });
      }
    }
    for (const qa of state.quizAttempts) {
      if (qa.title.toLowerCase().includes(q)) {
        results.push({
          id: qa.id,
          kind: qa.isExam ? 'Mock Exam' : 'Quiz',
          title: qa.title,
          subtitle: `Score: ${qa.percentage}%`,
          route: qa.isExam ? '/exam-simulator' : '/quiz',
          materialId: qa.materialId,
        });
      }
    }
    return results.slice(0, 10);
  }, [searchQuery, state.materials, state.notes, state.flashcardDecks, state.quizAttempts]);

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-navy-950">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-elevated"
      >
        Skip to main content
      </a>
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden shrink-0 border-r border-slate-200/80 bg-white transition-all duration-200 dark:border-slate-800/80 dark:bg-navy-900 lg:block ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarNavContent
            collapsed={collapsed}
            setCollapsed={setCollapsed}
            setMobileOpen={setMobileOpen}
            levelInfo={levelInfo}
            xp={state.profile.xp}
            streakDays={state.profile.streakDays}
          />
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            role="presentation"
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 overflow-y-auto border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900">
            <SidebarNavContent
              isMobile
              collapsed={collapsed}
              setCollapsed={setCollapsed}
              setMobileOpen={setMobileOpen}
              levelInfo={levelInfo}
              xp={state.profile.xp}
              streakDays={state.profile.streakDays}
            />
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-navy-900/80 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex w-44 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-sm text-slate-500 transition hover:border-brand-300 hover:bg-white dark:border-slate-700 dark:bg-navy-950 dark:text-slate-400 sm:w-80"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">Search materials, notes, tools...</span>
              </span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-400 sm:inline-block">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {activeMaterial && (
              <Link
                to="/workspace"
                title={`Active Material: ${activeMaterial.title}`}
                className="hidden max-w-[190px] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-white dark:border-slate-700 dark:bg-navy-950 dark:text-slate-200 xl:inline-flex"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
                <span className="truncate">{activeMaterial.title}</span>
              </Link>
            )}

            <div
              title={
                !serverHealth.reachable
                  ? 'Backend server unreachable'
                  : serverHealth.aiConfigured
                  ? `Connected to ${serverHealth.model}`
                  : 'Server GEMINI_API_KEY not configured'
              }
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium md:inline-flex ${
                serverHealth.reachable && serverHealth.aiConfigured
                  ? 'border-emerald-200/90 bg-emerald-50/80 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-amber-200/90 bg-amber-50/80 text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  serverHealth.reachable && serverHealth.aiConfigured
                    ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                    : 'bg-amber-500'
                }`}
              />
              {serverHealth.reachable && serverHealth.aiConfigured
                ? 'Gemini AI Ready'
                : serverHealth.reachable
                ? 'Server Config Needed'
                : 'Server Offline'}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {state.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen && unreadCount > 0) markNotificationsRead();
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                aria-haspopup="menu"
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-elevated dark:border-slate-800 dark:bg-navy-900">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Notifications
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {state.notifications.length} items
                    </span>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {state.notifications.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-navy-950/60"
                      >
                        <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">{n.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                aria-label="User profile menu"
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-950 dark:hover:bg-slate-800"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-violet-600 text-xs font-bold text-white">
                  {state.profile.avatarInitials}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-[110px] truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {state.profile.name}
                  </span>
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-elevated dark:border-slate-800 dark:bg-navy-900">
                  <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {state.profile.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">{state.profile.email}</p>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <Link
                      to="/profile"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <User className="h-4 w-4" />
                      User Profile
                    </Link>
                    <Link
                      to="/settings"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Settings className="h-4 w-4" />
                      Settings
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        signOut();
                        navigate('/auth');
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Smooth Page Transitions */}
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 p-4 focus:outline-none sm:p-6 lg:p-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-20 backdrop-blur-sm"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search StudyVerse"
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated dark:border-slate-800 dark:bg-navy-900"
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                autoFocus
                type="text"
                aria-label="Search uploaded materials, notes, flashcards, quizzes"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search uploaded materials, notes, flashcards, quizzes..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search modal"
                className="rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                ESC
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {!searchQuery.trim() ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  Type to search across your StudyVerse library, or jump directly to a tool:
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {[
                      { label: '+ Upload Material', to: '/workspace' },
                      { label: 'Scan Handwritten Notes', to: '/handwritten-scanner' },
                      { label: 'AI Voice Teacher', to: '/voice-teacher' },
                      { label: 'Answer Evaluator', to: '/answer-evaluator' },
                      { label: 'Paper Analyzer', to: '/paper-analyzer' },
                      { label: 'Study Rooms', to: '/study-rooms' },
                    ].map((quick) => (
                      <button
                        key={quick.to}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(quick.to);
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        {quick.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : searchResults.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  No matches found for &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => {
                      if (item.materialId) setActiveMaterialId(item.materialId);
                      setSearchOpen(false);
                      navigate(item.route);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{item.title}</p>
                      <p className="text-xs text-slate-500">{item.subtitle}</p>
                    </div>
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                      {item.kind}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="no-print fixed right-4 top-20 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-elevated ${
              t.variant === 'success'
                ? 'border-emerald-200 bg-white text-slate-900 dark:border-emerald-800 dark:bg-navy-900 dark:text-white'
                : t.variant === 'error'
                ? 'border-rose-200 bg-white text-rose-900 dark:border-rose-800 dark:bg-navy-900 dark:text-rose-200'
                : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-navy-900 dark:text-white'
            }`}
          >
            {t.variant === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            ) : t.variant === 'info' ? (
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
            ) : (
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            )}
            <div className="flex-1">
              <p className="font-semibold">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
