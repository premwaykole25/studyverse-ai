import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../src/components/layout/AppShell';
import { LandingPage } from '../src/pages/LandingPage';

const toggleThemeMock = vi.fn();
const markNotificationsReadMock = vi.fn();
const signOutMock = vi.fn();
const setActiveMaterialIdMock = vi.fn();
const dismissToastMock = vi.fn();

vi.mock('../src/store/StudyVerseContext', () => ({
  useStudyVerse: () => ({
    state: {
      profile: {
        name: 'Prem Student',
        email: 'prem@example.com',
        avatarInitials: 'PS',
        xp: 240,
        streakDays: 4,
        isAuthenticated: true,
      },
      settings: { theme: 'light' },
      materials: [
        {
          id: 'mat-1',
          title: 'Photosynthesis Notes',
          sourceType: 'text',
          extractedText: 'Chlorophyll absorbs sunlight.',
          wordCount: 4,
        },
      ],
      notes: [],
      flashcardDecks: [],
      quizAttempts: [],
      notifications: [
        { id: 'n1', title: 'Welcome', description: 'Ready to study!', read: false },
      ],
    },
    activeMaterial: { id: 'mat-1', title: 'Photosynthesis Notes', wordCount: 4 },
    serverHealth: { reachable: true, aiConfigured: true, model: 'gemini-3.5-flash-lite' },
    toggleTheme: toggleThemeMock,
    markNotificationsRead: markNotificationsReadMock,
    signOut: signOutMock,
    setActiveMaterialId: setActiveMaterialIdMock,
    toasts: [],
    dismissToast: dismissToastMock,
  }),
}));

describe('LandingPage and AppShell accessibility & navigation', () => {
  beforeEach(() => {
    toggleThemeMock.mockReset();
    markNotificationsReadMock.mockReset();
    signOutMock.mockReset();
    setActiveMaterialIdMock.mockReset();
  });

  it('renders LandingPage with main landmark, navigation, skip link, and h1 heading', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Primary landing navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/deep mastery/i);
    expect(screen.getByText(/Google Gemini AI is active and ready/i)).toBeInTheDocument();
  });

  it('renders AppShell skip link, theme switcher, and searchable command modal', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppShell>
          <h1>Dashboard Content</h1>
        </AppShell>
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { name: 'Dashboard Content' }));
    expect(screen.getByText('Gemini AI Ready')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Toggle color theme/i }));
    expect(toggleThemeMock).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: /Search materials, notes, tools/i }));
    const dialog = screen.getByRole('dialog', { name: /Search StudyVerse/i });
    expect(dialog).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Search uploaded materials/i);
    await user.type(searchInput, 'Photo');
    expect(screen.getByRole('button', { name: /Photosynthesis Notes/i })).toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'UnmatchedTopicXYZ');
    expect(screen.getByText(/No matches found/i)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /Search StudyVerse/i })).not.toBeInTheDocument();
  });
});
