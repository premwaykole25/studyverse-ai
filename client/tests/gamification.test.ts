import { describe, expect, it } from 'vitest';
import {
  BADGE_CATALOG,
  calculateLevel,
  formatBytes,
  formatDuration,
  getTodayIsoDate,
} from '../src/lib/gamification';

describe('gamification utilities', () => {
  it('calculates levels and progress accurately across boundaries', () => {
    const lv1 = calculateLevel(0);
    expect(lv1.level).toBe(1);
    expect(lv1.title).toBe('Curious Learner');
    expect(lv1.progressPercent).toBe(0);

    const lv3 = calculateLevel(400);
    expect(lv3.level).toBe(3);
    expect(lv3.title).toBe('Concept Builder');
    expect(lv3.currentLevelXp).toBe(0);

    const high = calculateLevel(4000);
    expect(high.level).toBe(7);
    expect(high.title).toBe('StudyVerse Luminary');
    expect(high.progressPercent).toBeGreaterThan(0);
  });

  it('formats durations and byte sizes cleanly', () => {
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(125)).toBe('2m 5s');
    expect(formatBytes(undefined)).toBe('');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB');
  });

  it('returns YYYY-MM-DD date string and valid badge catalog', () => {
    expect(getTodayIsoDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(BADGE_CATALOG.length).toBeGreaterThanOrEqual(7);
    expect(new Set(BADGE_CATALOG.map((b) => b.id)).size).toBe(BADGE_CATALOG.length);
  });
});
