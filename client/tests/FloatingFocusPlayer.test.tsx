import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { FloatingFocusPlayer } from '../src/components/focus/FloatingFocusPlayer';
import { FocusMusicProvider } from '../src/store/FocusMusicContext';

describe('FloatingFocusPlayer & FocusMusicProvider', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts OFF by default and never autoplays without user interaction', () => {
    render(
      <FocusMusicProvider>
        <FloatingFocusPlayer />
      </FocusMusicProvider>
    );

    const powerBtn = screen.getByRole('button', { name: /Turn Focus Music ON/i });
    expect(powerBtn).toHaveAttribute('aria-pressed', 'false');
    expect(powerBtn).toHaveTextContent('OFF');
  });

  it('expands player panel, toggles music ON, switches to Pomodoro 25:00/05:00 modes', async () => {
    const user = userEvent.setup();
    render(
      <FocusMusicProvider>
        <FloatingFocusPlayer />
      </FocusMusicProvider>
    );

    await user.click(screen.getByRole('button', { name: /Turn Focus Music ON/i }));
    expect(screen.getByRole('button', { name: /Turn Focus Music OFF/i })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /Expand player/i }));
    expect(screen.getByText('STUDYVERSE Focus Music')).toBeInTheDocument();
    const pomodoroTab = screen.getByRole('button', { name: /Pomodoro/i });
    expect(pomodoroTab).toBeInTheDocument();

    await user.click(pomodoroTab);
    expect(screen.getByText('25:00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /5m Break/i }));
    expect(screen.getByText('05:00')).toBeInTheDocument();
  });
});
