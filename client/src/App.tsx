import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { StudyBuddyWidget } from '@/components/buddy/StudyBuddyWidget';
import { FloatingFocusPlayer } from '@/components/focus/FloatingFocusPlayer';
import { AppShell } from '@/components/layout/AppShell';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { AnswerEvaluatorPage } from '@/pages/AnswerEvaluatorPage';
import { AuthPage } from '@/pages/AuthPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ExamRevisionPage } from '@/pages/ExamRevisionPage';
import { ExamSimulatorPage } from '@/pages/ExamSimulatorPage';
import { FlashcardsPage } from '@/pages/FlashcardsPage';
import { HandwrittenScannerPage } from '@/pages/HandwrittenScannerPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { LandingPage } from '@/pages/LandingPage';
import { MindMapsPage } from '@/pages/MindMapsPage';
import { PaperAnalyzerPage } from '@/pages/PaperAnalyzerPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { QuizPage } from '@/pages/QuizPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SmartNotesPage } from '@/pages/SmartNotesPage';
import { StudyPlannerPage } from '@/pages/StudyPlannerPage';
import { StudyRoomsPage } from '@/pages/StudyRoomsPage';
import { TutorPage } from '@/pages/TutorPage';
import { VoiceTeacherPage } from '@/pages/VoiceTeacherPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { FocusMusicProvider } from '@/store/FocusMusicContext';
import { StudyBuddyProvider } from '@/store/StudyBuddyContext';
import { StudyVerseProvider, useStudyVerse } from '@/store/StudyVerseContext';

const ShellRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, hydrated } = useStudyVerse();
  if (!hydrated) return null;
  if (!state.profile.isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return <AppShell>{children}</AppShell>;
};

const RootEntry: React.FC = () => {
  const { state, hydrated } = useStudyVerse();
  if (!hydrated) return null;
  if (!state.profile.isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return <Navigate to="/dashboard" replace />;
};

const AuthEntry: React.FC = () => {
  const { state, hydrated } = useStudyVerse();
  if (!hydrated) return null;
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
