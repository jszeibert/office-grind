import type { TileColor } from "@/constants";

export interface EnemyDef {
  hp: number;
}

export interface LevelConfig {
  cols: number;
  rows: number;
  /**
   * Relative spawn weight per task-tile color.
   * Colors not listed here will not spawn — no separate allowedColors needed.
   */
  taskWeights: Partial<Record<TileColor, number>>;
  /** Enemy (burnout) tiles pre-placed on the board. One entry = one tile. */
  enemies: EnemyDef[];
}

export const LEVELS: LevelConfig[] = [
  {
    // Level 0 — Junior: 6×6, 4 colors, 1 enemy
    cols: 6,
    rows: 6,
    taskWeights: { blue: 3, green: 2, orange: 3, pink: 1 },
    enemies: [{ hp: 5 }],
  },
  {
    // Level 1 — Mid: 8×8, all 6 colors, 1 enemy
    cols: 8,
    rows: 8,
    taskWeights: { blue: 3, red: 2, green: 2, purple: 1, orange: 2, pink: 1 },
    enemies: [{ hp: 7 }],
  },
  {
    // Level 2 — Senior: 10×10, meeting-heavy, 2 enemies
    cols: 10,
    rows: 10,
    taskWeights: { blue: 2, red: 4, green: 2, purple: 1, orange: 2, pink: 1 },
    enemies: [{ hp: 5 }, { hp: 5 }],
  },
];

export function getLevelConfig(index: number): LevelConfig {
  return LEVELS[Math.max(0, Math.min(index, LEVELS.length - 1))];
}
