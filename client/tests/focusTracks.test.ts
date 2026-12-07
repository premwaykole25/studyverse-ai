import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { FOCUS_CATEGORIES, FOCUS_TRACKS } from '../src/data/focusTracks';

describe('Focus Music track catalog', () => {
  it('covers all 6 required focus categories', () => {
    const ids = FOCUS_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual(['lofi', 'rain', 'piano', 'nature', 'whitenoise', 'ambient']);
  });

  it('has 12 playable audio tracks pointing to real WAV files in public/audio', () => {
    expect(FOCUS_TRACKS).toHaveLength(12);
    for (const track of FOCUS_TRACKS) {
      expect(track.src.startsWith('/audio/')).toBe(true);
      const diskPath = path.resolve(process.cwd(), 'public', track.src.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(1000);
    }
  });
});
