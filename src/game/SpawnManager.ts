import type { TileColor } from "@/constants";
import type { LevelConfig } from "@/levels/LevelConfig";

/**
 * Pure TypeScript — no Phaser imports.
 *
 * Draws the next task-tile color from the level's taskWeights.
 * Colors not listed in taskWeights will not spawn.
 * Weights are relative: { blue: 3, green: 1 } means blue spawns 3× as often.
 */
export class SpawnManager {
  private readonly pool: TileColor[];

  constructor(level: LevelConfig) {
    this.pool = (Object.entries(level.taskWeights) as [TileColor, number][]).flatMap(([color, w]) =>
      Array<TileColor>(w).fill(color)
    );
  }

  /** Return a randomly weighted next task-tile color. */
  nextColor(): TileColor {
    return this.pool[Math.floor(Math.random() * this.pool.length)];
  }
}
