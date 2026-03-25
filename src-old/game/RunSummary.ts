import { NORMAL_TILE_KINDS, type TileKind } from "@/constants";
import type { BoardSnapshot } from "@/game/BoardState";

const HIGH_SCORE_STORAGE_KEY = "office-grind-highscore";

export interface RunSummary {
  totalScore: number;
  totalMoves: number;
  longestChain: number;
  taskStats: Record<TileKind, number>;
  reachedLevel: number;
  clearedLevels: number;
}

export function createEmptyRunSummary(): RunSummary {
  return {
    totalScore: 0,
    totalMoves: 0,
    longestChain: 0,
    taskStats: createEmptyTaskStats(),
    reachedLevel: 0,
    clearedLevels: 0,
  };
}

export function normalizeRunSummary(summary?: Partial<RunSummary>): RunSummary {
  const base = createEmptyRunSummary();

  return {
    totalScore: summary?.totalScore ?? base.totalScore,
    totalMoves: summary?.totalMoves ?? base.totalMoves,
    longestChain: summary?.longestChain ?? base.longestChain,
    taskStats: {
      ...base.taskStats,
      ...(summary?.taskStats ?? {}),
    },
    reachedLevel: summary?.reachedLevel ?? base.reachedLevel,
    clearedLevels: summary?.clearedLevels ?? base.clearedLevels,
  };
}

export function finalizeRunSummary(
  currentSummary: RunSummary | undefined,
  snapshot: BoardSnapshot,
  levelId: number,
  levelCleared: boolean
): RunSummary {
  const base = normalizeRunSummary(currentSummary);
  const taskStats = createEmptyTaskStats();

  for (const kind of NORMAL_TILE_KINDS) {
    taskStats[kind] = base.taskStats[kind] + snapshot.stats[kind];
  }

  return {
    totalScore: base.totalScore + snapshot.score,
    totalMoves: base.totalMoves + snapshot.moves,
    longestChain: Math.max(base.longestChain, snapshot.longestChain),
    taskStats,
    reachedLevel: Math.max(base.reachedLevel, levelId),
    clearedLevels: Math.max(base.clearedLevels, levelCleared ? levelId : base.clearedLevels),
  };
}

export function countTasks(summary: RunSummary): number {
  return Object.values(summary.taskStats).reduce((total, value) => total + value, 0);
}

export function loadHighScore(): number {
  try {
    const stored = globalThis.localStorage?.getItem(HIGH_SCORE_STORAGE_KEY);
    return stored ? Number.parseInt(stored, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

export function storeHighScore(score: number): number {
  const nextHighScore = Math.max(loadHighScore(), score);

  try {
    globalThis.localStorage?.setItem(HIGH_SCORE_STORAGE_KEY, `${nextHighScore}`);
  } catch {
    return nextHighScore;
  }

  return nextHighScore;
}

function createEmptyTaskStats(): Record<TileKind, number> {
  return {
    email: 0,
    meeting: 0,
    coffee: 0,
    socialising: 0,
    filing: 0,
    bathroom: 0,
  };
}
