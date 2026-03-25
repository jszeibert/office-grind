import Phaser from "phaser";
import type { Tile } from "@/gameobjects/Tile";
import type { Position } from "@/game/ChainManager";
import { isTerminalType } from "@/constants";
import { tweenAsync } from "@/utils/tweenAsync";

type TileGrid = (Tile | null)[][];

/**
 * Pure physics subsystem: per-column segment gravity with animated fall + bounce settle.
 * Mutates the `tiles` grid in-place, driven by tween animations on the scene.
 */
export class GravitySystem {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tiles: TileGrid,
    private readonly rows: number,
    private readonly cols: number,
    private readonly cellSize: number,
    private readonly getPlayerCell: () => Position
  ) {}

  /** Apply gravity to all columns and wait for all animations to complete. */
  async apply(): Promise<void> {
    const { cols, rows } = this;
    const tweenPromises: Promise<void>[] = [];

    for (let col = 0; col < cols; col++) {
      let bottom = rows - 1;

      while (bottom >= 0) {
        if (this._isBlocking(bottom, col)) {
          bottom--;
          continue;
        }

        // Find the top boundary of this free segment
        let top = bottom;
        while (top >= 0 && !this._isBlocking(top, col)) top--;
        top++; // first non-blocking row in segment

        // Collect movable tiles within the segment (bottom → top)
        const falling: Tile[] = [];
        for (let r = bottom; r >= top; r--) {
          const tile = this.tiles[r][col];
          if (tile && (tile.tileType === "task" || tile.tileType === "cookie")) {
            falling.push(tile);
          }
        }

        // Pack to bottom of segment
        let fi = 0;
        for (let r = bottom; r >= top; r--) {
          if (fi < falling.length) {
            const tile = falling[fi++];
            this.tiles[r][col] = tile;
            const targetY = r * this.cellSize + this.cellSize / 2;
            if (tile.y !== targetY) {
              tweenPromises.push(this._fallTween(tile, targetY));
            }
          } else {
            this.tiles[r][col] = null;
          }
        }

        bottom = top - 1;
      }
    }

    await Promise.all(tweenPromises);
  }

  private _isBlocking(row: number, col: number): boolean {
    const pc = this.getPlayerCell();
    if (row === pc.row && col === pc.col) return true;
    const tile = this.tiles[row][col];
    return tile !== null && isTerminalType(tile.tileType);
  }

  /** Three-phase fall: drop → bounce-up → settle. */
  private async _fallTween(tile: Tile, targetY: number): Promise<void> {
    const cells = Math.abs(targetY - tile.y) / this.cellSize;
    const duration = Math.min(100 + cells * 60, 320);
    const bounceH = Math.min(this.cellSize * 0.1, 10);

    await tweenAsync(this.scene, {
      targets: tile,
      y: targetY,
      duration,
      ease: "Cubic.easeIn",
    });
    await tweenAsync(this.scene, {
      targets: tile,
      y: targetY - bounceH,
      duration: 70,
      ease: "Cubic.easeOut",
    });
    await tweenAsync(this.scene, {
      targets: tile,
      y: targetY,
      duration: 55,
      ease: "Cubic.easeIn",
    });
  }
}
