import Phaser from "phaser";
import type { Tile } from "@/gameobjects/Tile";
import type { MovementInfo } from "@/game/BoardState";
import { tweenAsync } from "@/utils/tweenAsync";

/**
 * Pure Phaser animation layer for gravity.
 * Receives pre-computed movements from BoardState and tweens each Tile
 * from its current visual position to the target row.
 * Contains no game logic.
 */
export class GravityAnimator {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly cellSize: number
  ) {}

  /** Animate all gravity movements in parallel and wait until all are done. */
  async animate(movements: MovementInfo[], tileMap: Map<number, Tile>): Promise<void> {
    const promises = movements.map(({ uid, to }) => {
      const tile = tileMap.get(uid);
      if (!tile) return Promise.resolve();
      const targetY = to.row * this.cellSize + this.cellSize / 2;
      return this._fallTween(tile, targetY);
    });
    await Promise.all(promises);
  }

  /** Three-phase fall: drop → bounce-up → settle. */
  private async _fallTween(tile: Tile, targetY: number): Promise<void> {
    const cells = Math.abs(targetY - tile.y) / this.cellSize;
    const duration = Math.min(100 + cells * 60, 320);
    const bounceH = Math.min(this.cellSize * 0.1, 10);

    await tweenAsync(this.scene, { targets: tile, y: targetY, duration, ease: "Cubic.easeIn" });
    await tweenAsync(this.scene, {
      targets: tile,
      y: targetY - bounceH,
      duration: 70,
      ease: "Cubic.easeOut",
    });
    await tweenAsync(this.scene, { targets: tile, y: targetY, duration: 55, ease: "Cubic.easeIn" });
  }
}
