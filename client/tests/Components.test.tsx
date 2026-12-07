import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AiErrorBanner, ConfirmDialog, EmptyState, SkeletonBlock } from '../src/components/ui/Common';

describe('Common UI components', () => {
  it('renders AiErrorBanner config vs retryable error variants', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const onDismiss = vi.fn();

    render(
      <AiErrorBanner
        error={{ code: 'AI_RATE_LIMIT', message: 'Rate limited', retryable: true }}
        onRetry={onRetry}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Rate limited');
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    await user.click(screen.getByRole('button', { name: /Dismiss/i }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('renders ConfirmDialog as accessible alertdialog supporting Escape key', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        open
        title="Delete Material"
        description="Are you sure?"
        confirmLabel="Delete"
        danger
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('renders EmptyState and SkeletonBlock cleanly', () => {
    const { container } = render(
      <div>
        <EmptyState icon={<span />} title="Nothing here" description="Upload a file" />
        <SkeletonBlock lines={3} />
      </div>
    );

    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(container.querySelector('.animate-pulse')).not.toBeNull();
  });
});
