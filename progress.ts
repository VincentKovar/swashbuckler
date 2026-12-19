import type {DifficultyMode} from './types';

/** Ladder progress kept in the browser between visits. */
export interface SavedProgress {
  difficulty: DifficultyMode;
  unlockedByTier: Record<DifficultyMode, number>;
  clearedTiers: Record<DifficultyMode, boolean>;
  wonFinalByTier: Record<DifficultyMode, boolean>;
}

const STORAGE_KEY = 'swashbuckler-progress-v1';
const MODES: DifficultyMode[] = ['squire', 'musketeer', 'grandmaster'];

/** Returns saved progress, or defaults if nothing usable is stored. */
export function loadProgress(maxLevel: number): SavedProgress {
  let saved: any = null;
  try {
    saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    // Storage blocked or corrupted: start fresh.
  }
  const level = (value: unknown) =>
    Number.isInteger(value)
      ? Math.min(maxLevel, Math.max(1, value as number))
      : 1;
  const tiers = <T>(read: (mode: DifficultyMode) => T) =>
    Object.fromEntries(MODES.map((m) => [m, read(m)])) as Record<
      DifficultyMode,
      T
    >;
  return {
    difficulty: MODES.includes(saved?.difficulty) ? saved.difficulty : 'squire',
    unlockedByTier: tiers((m) => level(saved?.unlockedByTier?.[m])),
    clearedTiers: tiers((m) => saved?.clearedTiers?.[m] === true),
    wonFinalByTier: tiers((m) => saved?.wonFinalByTier?.[m] === true),
  };
}

export function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage blocked or full: progress lasts for this visit only.
  }
}
