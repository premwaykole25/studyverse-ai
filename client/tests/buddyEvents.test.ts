import { describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../src/data/defaultState';
import { subscribeBuddyReactions, triggerBuddyReaction } from '../src/lib/buddyEvents';

describe('buddyEvents & defaultState', () => {
  it('dispatches and unsubscribes buddy reactions cleanly', () => {
    const handler = vi.fn();
    const unsub = subscribeBuddyReactions(handler);

    triggerBuddyReaction('quiz-correct', 'Great job!');
    expect(handler).toHaveBeenCalledWith({ type: 'quiz-correct', message: 'Great job!' });

    unsub();
    triggerBuddyReaction('chapter-complete', 'Done!');
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('creates clean default workspace state without fake demo content', () => {
    const def = createDefaultState();
    expect(def.profile.isAuthenticated).toBe(false);
    expect(def.materials).toEqual([]);
    expect(def.notes).toEqual([]);
    expect(def.quizAttempts).toEqual([]);
  });
});
