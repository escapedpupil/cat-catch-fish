import { CatId } from './config';
import type { CatchRecord } from './rules';

export interface FishBookEntry {
  caughtCount: number;
  bestScore: number;
  maxSizeCm: number;
}

export interface SaveData {
  nickname: string;
  selectedCat: CatId;
  soundEnabled: boolean;
  musicEnabled: boolean;
  bestScore: number;
  totalMatches: number;
  totalWins: number;
  fishBook: Record<string, FishBookEntry>;
}

const STORAGE_KEY = 'meow_fishing_save_v1';

const DEFAULT_SAVE: SaveData = {
  nickname: '小鱼干玩家',
  selectedCat: 'orange_cat',
  soundEnabled: true,
  musicEnabled: true,
  bestScore: 0,
  totalMatches: 0,
  totalWins: 0,
  fishBook: {},
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, fishBook: {} };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      fishBook: parsed.fishBook && typeof parsed.fishBook === 'object' ? parsed.fishBook : {},
    };
  } catch {
    return { ...DEFAULT_SAVE, fishBook: {} };
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function recordMatchIntoSave(
  prev: SaveData,
  playerScore: number,
  didWin: boolean,
  catches: CatchRecord[]
): SaveData {
  const nextBook: Record<string, FishBookEntry> = { ...prev.fishBook };
  for (const c of catches) {
    const curr = nextBook[c.fishId] ?? { caughtCount: 0, bestScore: 0, maxSizeCm: 0 };
    nextBook[c.fishId] = {
      caughtCount: curr.caughtCount + 1,
      bestScore: Math.max(curr.bestScore, c.totalScore),
      maxSizeCm: Math.max(curr.maxSizeCm, c.sizeCm),
    };
  }
  const updated: SaveData = {
    ...prev,
    bestScore: Math.max(prev.bestScore, playerScore),
    totalMatches: prev.totalMatches + 1,
    totalWins: prev.totalWins + (didWin ? 1 : 0),
    fishBook: nextBook,
  };
  writeSaveData(updated);
  return updated;
}
