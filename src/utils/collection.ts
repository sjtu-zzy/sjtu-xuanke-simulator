import { EndingInfo, GameMode } from '../types';

const COLLECTION_KEY = 'sjtu-xuanke-collection-v1';

export interface UnlockedEndingRecord {
  id: string;
  firstUnlockedAt: number;
  count: number;
}

export interface UnlockedTitleRecord {
  title: string;
  firstUnlockedAt: number;
  count: number;
}

export interface PlayerCollectionState {
  version: 1;
  totalRuns: number;
  unlockedEndings: Record<string, UnlockedEndingRecord>;
  unlockedTitles: Record<string, UnlockedTitleRecord>;
  bestStoryAvgRating: number;
  bestStoryCredits: number;
  bestSpeedrunAvgRating: number;
  bestSpeedrunCredits: number;
  bestSpeedrunElapsedMs: number | null;
}

export interface RecordRunResult {
  next: PlayerCollectionState;
  newlyUnlockedEnding: boolean;
  newlyUnlockedTitles: string[];
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createEmptyCollection(): PlayerCollectionState {
  return {
    version: 1,
    totalRuns: 0,
    unlockedEndings: {},
    unlockedTitles: {},
    bestStoryAvgRating: 0,
    bestStoryCredits: 0,
    bestSpeedrunAvgRating: 0,
    bestSpeedrunCredits: 0,
    bestSpeedrunElapsedMs: null,
  };
}

export function loadCollection(): PlayerCollectionState {
  const storage = getSafeStorage();
  if (!storage) return createEmptyCollection();
  try {
    const raw = storage.getItem(COLLECTION_KEY);
    if (!raw) return createEmptyCollection();
    const parsed = JSON.parse(raw) as Partial<PlayerCollectionState>;
    if (!parsed || parsed.version !== 1) return createEmptyCollection();
    return {
      version: 1,
      totalRuns: typeof parsed.totalRuns === 'number' && parsed.totalRuns >= 0 ? parsed.totalRuns : 0,
      unlockedEndings:
        parsed.unlockedEndings && typeof parsed.unlockedEndings === 'object'
          ? parsed.unlockedEndings
          : {},
      unlockedTitles:
        parsed.unlockedTitles && typeof parsed.unlockedTitles === 'object'
          ? parsed.unlockedTitles
          : {},
      bestStoryAvgRating:
        typeof parsed.bestStoryAvgRating === 'number' ? parsed.bestStoryAvgRating : 0,
      bestStoryCredits:
        typeof parsed.bestStoryCredits === 'number' ? parsed.bestStoryCredits : 0,
      bestSpeedrunAvgRating:
        typeof parsed.bestSpeedrunAvgRating === 'number' ? parsed.bestSpeedrunAvgRating : 0,
      bestSpeedrunCredits:
        typeof parsed.bestSpeedrunCredits === 'number' ? parsed.bestSpeedrunCredits : 0,
      bestSpeedrunElapsedMs:
        typeof parsed.bestSpeedrunElapsedMs === 'number' && parsed.bestSpeedrunElapsedMs >= 0
          ? parsed.bestSpeedrunElapsedMs
          : null,
    };
  } catch {
    return createEmptyCollection();
  }
}

export function saveCollection(state: PlayerCollectionState): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(COLLECTION_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearCollection(): PlayerCollectionState {
  const empty = createEmptyCollection();
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(COLLECTION_KEY);
    } catch {
      // ignore storage errors
    }
  }
  return empty;
}

export function recordRunToCollection(
  prev: PlayerCollectionState,
  params: {
    mode: GameMode;
    ending: EndingInfo;
    titles: string[];
    enrolledCount: number;
    totalCredits: number;
    avgRating: number;
    elapsedMs: number;
    now?: number;
  }
): RecordRunResult {
  const { mode, ending, titles, enrolledCount, totalCredits, avgRating, elapsedMs } = params;
  const now = params.now ?? Date.now();

  const existingEnding = prev.unlockedEndings[ending.id];
  const newlyUnlockedEnding = !existingEnding;
  const unlockedEndings: Record<string, UnlockedEndingRecord> = {
    ...prev.unlockedEndings,
    [ending.id]: existingEnding
      ? { ...existingEnding, count: existingEnding.count + 1 }
      : { id: ending.id, firstUnlockedAt: now, count: 1 },
  };

  const unlockedTitles: Record<string, UnlockedTitleRecord> = { ...prev.unlockedTitles };
  const newlyUnlockedTitles: string[] = [];
  for (const title of titles) {
    const existing = unlockedTitles[title];
    if (!existing) {
      newlyUnlockedTitles.push(title);
      unlockedTitles[title] = { title, firstUnlockedAt: now, count: 1 };
    } else {
      unlockedTitles[title] = { ...existing, count: existing.count + 1 };
    }
  }

  let bestStoryAvgRating = prev.bestStoryAvgRating;
  let bestStoryCredits = prev.bestStoryCredits;
  let bestSpeedrunAvgRating = prev.bestSpeedrunAvgRating;
  let bestSpeedrunCredits = prev.bestSpeedrunCredits;
  let bestSpeedrunElapsedMs = prev.bestSpeedrunElapsedMs;

  if (mode === 'story') {
    if (enrolledCount > 0 && avgRating > bestStoryAvgRating) bestStoryAvgRating = avgRating;
    if (totalCredits > bestStoryCredits) bestStoryCredits = totalCredits;
  } else {
    if (enrolledCount > 0 && avgRating > bestSpeedrunAvgRating) bestSpeedrunAvgRating = avgRating;
    if (totalCredits > bestSpeedrunCredits) bestSpeedrunCredits = totalCredits;
    if (
      enrolledCount >= 3 &&
      elapsedMs > 0 &&
      (bestSpeedrunElapsedMs === null || elapsedMs < bestSpeedrunElapsedMs)
    ) {
      bestSpeedrunElapsedMs = elapsedMs;
    }
  }

  return {
    next: {
      version: 1,
      totalRuns: prev.totalRuns + 1,
      unlockedEndings,
      unlockedTitles,
      bestStoryAvgRating,
      bestStoryCredits,
      bestSpeedrunAvgRating,
      bestSpeedrunCredits,
      bestSpeedrunElapsedMs,
    },
    newlyUnlockedEnding,
    newlyUnlockedTitles,
  };
}
