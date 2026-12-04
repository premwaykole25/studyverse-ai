export type BuddyReactionType =
  | 'welcome'
  | 'pomodoro-start'
  | 'pomodoro-break'
  | 'quiz-correct'
  | 'quiz-wrong'
  | 'quiz-success'
  | 'chapter-complete';

export interface BuddyReactionDetail {
  type: BuddyReactionType;
  message?: string;
}

const EVENT_NAME = 'studyverse:buddy-reaction';

export function triggerBuddyReaction(type: BuddyReactionType, message?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<BuddyReactionDetail>(EVENT_NAME, {
      detail: { type, message },
    })
  );
}

export function subscribeBuddyReactions(
  handler: (detail: BuddyReactionDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (evt: Event) => {
    const custom = evt as CustomEvent<BuddyReactionDetail>;
    if (custom.detail) handler(custom.detail);
  };
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}
