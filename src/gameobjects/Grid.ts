import Phaser from "phaser";
import { Tile } from "@/gameobjects/Tile";

/**
 * Styled board grid.
 *
 * Pass explicit x/y/width/height — the Grid fills that area and computes
 * cellSize automatically from (width / cols) and (height / rows).
 * Centering is the caller's responsibility.
 */
export class Grid extends Phaser.GameObjects.Container {
  readonly cols: number;
  readonly rows: number;
  readonly cellSize: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    cols = 8,
    rows = 8
  ) {
    super(scene, x, y);

    this.cols = cols;
    this.rows = rows;
    this.cellSize = Math.floor(Math.min(width / cols, height / rows));

    this._drawGrid();
    this._fillTiles();

    scene.add.existing(this);
  }

  private _drawGrid(): void {
    const { cols, rows, cellSize } = this;
    const gridW = cellSize * cols;
    const gridH = cellSize * rows;
    const graphics = this.scene.add.graphics();

    // Backdrop — rounded rect with warm brown fill + border
    graphics.fillStyle(0x4a2a24, 0.9);
    graphics.lineStyle(3, 0x7e5a4c, 1);
    graphics.fillRoundedRect(-10, -10, gridW + 20, gridH + 20, 24);
    graphics.strokeRoundedRect(-10, -10, gridW + 20, gridH + 20, 24);

    // Alternating cell backgrounds
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cellSize;
        const y = row * cellSize;
        graphics.fillStyle((row + col) % 2 === 0 ? 0x2a1a17 : 0x241613, 0.8);
        graphics.fillRoundedRect(x + 3, y + 3, cellSize - 6, cellSize - 6, 14);
      }
    }

    this.add(graphics);
  }

  private _fillTiles(): void {
    const { cols, rows, cellSize } = this;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        // Cell centre in container-local coordinates
        const x = col * cellSize + cellSize / 2;
        const y = row * cellSize + cellSize / 2;
        const tile = new Tile(this.scene, x, y, cellSize, Tile.randomFrame());
        this.add(tile);
      }
    }
  }
}
