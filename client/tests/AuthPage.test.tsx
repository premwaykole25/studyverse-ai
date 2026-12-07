import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthPage } from '../src/pages/AuthPage';

const updateProfileMock = vi.fn();
const pushToastMock = vi.fn();
const navigateMock = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock('../src/store/StudyVerseContext', () => ({
  useStudyVerse: () => ({
    updateProfile: updateProfileMock,
    pushToast: pushToastMock,
  }),
}));

describe('AuthPage sign-up and sign-in workflow', () => {
  beforeEach(() => {
    updateProfileMock.mockReset();
    pushToastMock.mockReset();
    navigateMock.mockReset();
  });

  it('renders empty form fields by default with zero pre-filled demo data', () => {
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    expect((screen.getByLabelText(/Full Name/i) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(/Email Address/i) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(/Password/i) as HTMLInputElement).value).toBe('');
  });

  it('validates missing name, invalid email, and short passwords before submitting', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /Create Account & Start Studying/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your full name.');

    await user.type(screen.getByLabelText(/Full Name/i), 'Prem Student');
    await user.type(screen.getByLabelText(/Email Address/i), 'invalid-email');
    await user.click(screen.getByRole('button', { name: /Create Account & Start Studying/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a valid email address.');

    await user.clear(screen.getByLabelText(/Email Address/i));
    await user.type(screen.getByLabelText(/Email Address/i), 'prem@example.com');
    await user.type(screen.getByLabelText(/Password/i), '123');
    await user.click(screen.getByRole('button', { name: /Create Account & Start Studying/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Password must be at least 6 characters.');
    expect(updateProfileMock).not.toHaveBeenCalled();
  });

  it('creates account and navigates to dashboard when valid input is submitted', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Prem Waykole');
    await user.type(screen.getByLabelText(/Email Address/i), 'prem@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'strongPass1');
    await user.click(screen.getByRole('button', { name: /Create Account & Start Studying/i }));

    expect(updateProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Prem Waykole',
        email: 'prem@example.com',
        isAuthenticated: true,
      })
    );
    expect(navigateMock).toHaveBeenCalledWith('/dashboard', { replace: true });
  });

  it('switches cleanly to Sign In mode using accessible tabs', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>
    );

    const signInTab = screen.getByRole('tab', { name: /Sign In/i });
    await user.click(signInTab);
    expect(signInTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByLabelText(/Full Name/i)).not.toBeInTheDocument();
  });
});
