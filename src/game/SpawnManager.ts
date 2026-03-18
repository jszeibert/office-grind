import type { TileKind } from "@/constants";
import type { LevelConfig } from "@/levels/LevelConfig";

export class SpawnManager {
  private readonly entries: Array<{ tile: TileKind; weight: number }>;
  private readonly totalWeight: number;

  constructor(level: LevelConfig) {
    this.entries = level.allowedTiles.map((tile) => ({
      tile,
      weight: Math.max(1, level.weights[tile] ?? 1),
    }));
    this.totalWeight = this.entries.reduce((sum, entry) => sum + entry.weight, 0);
  }

  nextTile(): TileKind {
    let roll = Math.random() * this.totalWeight;

    for (const entry of this.entries) {
      roll -= entry.weight;
      if (roll <= 0) {
        return entry.tile;
      }
    }

    return this.entries[this.entries.length - 1].tile;
  }
}
