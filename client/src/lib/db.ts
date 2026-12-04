import { openDB } from 'idb';
import type { StudyVersePersistedState } from '@/types/studyverse';

const DB_NAME = 'studyverse_ai_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'studyverse_workspace_v3';

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

export async function loadPersistedState(): Promise<StudyVersePersistedState | null> {
  try {
    const db = await getDb();
    const state = await db.get(STORE_NAME, STATE_KEY);
    return (state as StudyVersePersistedState) ?? null;
  } catch {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      return raw ? (JSON.parse(raw) as StudyVersePersistedState) : null;
    } catch {
      return null;
    }
  }
}

export async function savePersistedState(state: StudyVersePersistedState): Promise<void> {
  try {
    const db = await getDb();
    await db.put(STORE_NAME, state, STATE_KEY);
  } catch {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted environments
    }
  }
}

export async function clearPersistedState(): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(STORE_NAME, STATE_KEY);
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    // ignore
  }
}
