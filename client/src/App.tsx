import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { StudyBuddyWidget } from '@/components/buddy/StudyBuddyWidget';
import { FloatingFocusPlayer } from '@/components/focus/FloatingFocusPlayer';
import { AppShell } from '@/components/layout/AppShell';
import { SkeletonBlock } from '@/components/ui/Common';
import { AuthPage } from '@/pages/AuthPage';
import { FocusMusicProvider } from '@/store/FocusMusicContext';
import { StudyBuddyProvider } from '@/store/StudyBuddyContext';
import { StudyVerseProvider, useStudyVerse } from '@/store/StudyVerseContext';

const LandingPage = lazy(() => import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const WorkspacePage = lazy(() => import('@/pages/WorkspacePage').then((m) => ({ default: m.WorkspacePage })));
const HandwrittenScannerPage = lazy(() => import('@/pages/HandwrittenScannerPage').then((m) => ({ default: m.HandwrittenScannerPage })));
const SmartNotesPage = lazy(() => import('@/pages/SmartNotesPage').then((m) => ({ default: m.SmartNotesPage })));
const FlashcardsPage = lazy(() => import('@/pages/FlashcardsPage').then((m) => ({ default: m.FlashcardsPage })));
const QuizPage = lazy(() => import('@/pages/QuizPage').then((m) => ({ default: m.QuizPage })));
const TutorPage = lazy(() => import('@/pages/TutorPage').then((m) => ({ default: m.TutorPage })));
const VoiceTeacherPage = lazy(() => import('@/pages/VoiceTeacherPage').then((m) => ({ default: m.VoiceTeacherPage })));
const MindMapsPage = lazy(() => import('@/pages/MindMapsPage').then((m) => ({ default: m.MindMapsPage })));
const ExamRevisionPage = lazy(() => import('@/pages/ExamRevisionPage').then((m) => ({ default: m.ExamRevisionPage })));
const ExamSimulatorPage = lazy(() => import('@/pages/ExamSimulatorPage').then((m) => ({ default: m.ExamSimulatorPage })));
const PaperAnalyzerPage = lazy(() => import('@/pages/PaperAnalyzerPage').then((m) => ({ default: m.PaperAnalyzerPage })));
const AnswerEvaluatorPage = lazy(() => import('@/pages/AnswerEvaluatorPage').then((m) => ({ default: m.AnswerEvaluatorPage })));
const StudyRoomsPage = lazy(() => import('@/pages/StudyRoomsPage').then((m) => ({ default: m.StudyRoomsPage })));
const StudyPlannerPage = lazy(() => import('@/pages/StudyPlannerPage').then((m) => ({ default: m.StudyPlannerPage })));
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const HistoryPage = lazy(() => import('@/pages/HistoryPage').then((m) => ({ default: m.HistoryPage })));
const ProfilePage = lazy(() => import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const RouteFallback: React.FC = () => (
  <div className="mx-auto max-w-5xl space-y-4 p-6" aria-busy="true" aria-label="Loading page">
    <SkeletonBlock lines={5} />
  </div>
);

const ShellRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, hydrated } = useStudyVerse();
  if (!hydrated) return <RouteFallback />;
  if (!state.profile.isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return <AppShell>{children}</AppShell>;
};

const RootEntry: React.FC = () => {
  const { state, hydrated } = useStudyVerse();
  if (!hydrated) return <RouteFallback />;
  if (!state.profile.isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return <Navigate to="/dashboard" replace />;
};

const AuthEntry: React.FC = () => {
  const { state, hydrated } = useStudyVerse();
  if (!hydrated) return <RouteFallback />;
  if (state.profile.isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <AuthPage />;
};

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StudyVerseProvider>
        <FocusMusicProvider>
          <StudyBuddyProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
            <Route path="/" element={<RootEntry />} />
            <Route path="/auth" element={<AuthEntry />} />
            <Route path="/overview" element={<LandingPage />} />
            <Route
              path="/dashboard"
              element={
                <ShellRoute>
                  <DashboardPage />
                </ShellRoute>
              }
            />
            <Route
              path="/workspace"
              element={
                <ShellRoute>
                  <WorkspacePage />
                </ShellRoute>
              }
            />
            <Route
              path="/handwritten-scanner"
              element={
                <ShellRoute>
                  <HandwrittenScannerPage />
                </ShellRoute>
              }
            />
            <Route
              path="/notes"
              element={
                <ShellRoute>
                  <SmartNotesPage />
                </ShellRoute>
              }
            />
            <Route
              path="/flashcards"
              element={
                <ShellRoute>
                  <FlashcardsPage />
                </ShellRoute>
              }
            />
            <Route
              path="/quiz"
              element={
                <ShellRoute>
                  <QuizPage />
                </ShellRoute>
              }
            />
            <Route
              path="/tutor"
              element={
                <ShellRoute>
                  <TutorPage />
                </ShellRoute>
              }
            />
            <Route
              path="/voice-teacher"
              element={
                <ShellRoute>
                  <VoiceTeacherPage />
                </ShellRoute>
              }
            />
            <Route
              path="/mind-maps"
              element={
                <ShellRoute>
                  <MindMapsPage />
                </ShellRoute>
              }
            />
            <Route
              path="/revision"
              element={
                <ShellRoute>
                  <ExamRevisionPage />
                </ShellRoute>
              }
            />
            <Route
              path="/exam-simulator"
              element={
                <ShellRoute>
                  <ExamSimulatorPage />
                </ShellRoute>
              }
            />
            <Route
              path="/paper-analyzer"
              element={
                <ShellRoute>
                  <PaperAnalyzerPage />
                </ShellRoute>
              }
            />
            <Route
              path="/answer-evaluator"
              element={
                <ShellRoute>
                  <AnswerEvaluatorPage />
                </ShellRoute>
              }
            />
            <Route
              path="/study-rooms"
              element={
                <ShellRoute>
                  <StudyRoomsPage />
                </ShellRoute>
              }
            />
            <Route
              path="/planner"
              element={
                <ShellRoute>
                  <StudyPlannerPage />
                </ShellRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ShellRoute>
                  <AnalyticsPage />
                </ShellRoute>
              }
            />
            <Route
              path="/history"
              element={
                <ShellRoute>
                  <HistoryPage />
                </ShellRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ShellRoute>
                  <ProfilePage />
                </ShellRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ShellRoute>
                  <SettingsPage />
                </ShellRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
              </Suspense>
          <FloatingFocusPlayer />
          <StudyBuddyWidget />
        </BrowserRouter>
          </StudyBuddyProvider>
        </FocusMusicProvider>
      </StudyVerseProvider>
    </MotionConfig>
  );
}

export default App;
