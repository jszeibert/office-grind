import Phaser from "phaser";
import { HEALING_TILE_KINDS, MAX_HP, type TileKind } from "@/constants";
import type { BoardCell } from "@/game/BoardState";
import type { LayoutState } from "@/scenes/GameSceneTypes";
import type { Position } from "@/game/BoardState";

export function cellToWorld(position: Position, layout: LayoutState): Phaser.Math.Vector2 {
  return new Phaser.Math.Vector2(
    layout.boardX + position.col * layout.cellSize + layout.cellSize / 2,
    layout.boardY + position.row * layout.cellSize + layout.cellSize / 2
  );
}

export function tweenAsync(
  scene: Phaser.Scene,
  config: Phaser.Types.Tweens.TweenBuilderConfig
): Promise<void> {
  return new Promise((resolve) => {
    scene.tweens.add({
      ...config,
      onComplete: () => resolve(),
    });
  });
}

export function isTerminalCell(cell: BoardCell): boolean {
  return Boolean(cell && (cell.kind === "burnout" || cell.kind === "island"));
}

export function isCollectibleCell(cell: BoardCell): boolean {
  return Boolean(cell && (cell.kind === "tile" || cell.kind === "wildcard"));
}

export function applyPreviewTileEffect(hp: number, tileType: TileKind): number {
  const delta = HEALING_TILE_KINDS.has(tileType) ? 1 : -1;
  return Math.max(0, Math.min(MAX_HP, hp + delta));
}

export function buildScoreSteps(totalScore: number, count: number): number[] {
  if (count === 0) {
    return [];
  }

  let previous = 0;
  const steps: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const next = Math.round(((index + 1) / count) * totalScore);
    steps.push(next - previous);
    previous = next;
  }

  return steps;
}
