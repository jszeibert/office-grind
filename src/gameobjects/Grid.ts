import Phaser from "phaser";
import { Tile } from "@/gameobjects/Tile";
import { SpawnManager } from "@/game/SpawnManager";
import type { LevelConfig } from "@/levels/LevelConfig";
import type { TileInfo } from "@/game/ChainManager";
import { ALL_COLORS } from "@/constants";

const DEBUG = true;

/** Fraction of cellSize that counts as a hit (centered on the cell). */
const HITBOX_RATIO = 0.5;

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

  /** Row-major 2D array of tiles placed on the board. */
  private _tiles: (Tile | null)[][];

  /** Grid cell reserved for the player (bottom-left). */
  readonly playerCell: { row: number; col: number };

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    level: LevelConfig
  ) {
    super(scene, x, y);

    this.cols = level.cols;
    this.rows = level.rows;
    this.cellSize = Math.floor(Math.min(width / level.cols, height / level.rows));
    this._tiles = Array.from({ length: level.rows }, () => Array(level.cols).fill(null));
    this.playerCell = { row: level.rows - 1, col: 0 };

    this._drawGrid();
    this._populateGrid(level);
    if (DEBUG) this._drawDebugHitboxes();

    scene.add.existing(this);
  }

  /** Return the TileInfo at (row, col), or null if out of bounds / empty. */
  getTile(row: number, col: number): TileInfo | null {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
    const tile = this._tiles[row][col];
    if (!tile) return null;
    return { tileType: tile.tileType, color: tile.color };
  }

  /**
   * Convert a world-space point to a grid cell.
   * Uses an inset hitbox (HITBOX_RATIO of cellSize) so diagonal corners
   * between four tiles are dead zones — making diagonal dragging more precise.
   * Returns null if the point misses all hitboxes or is outside the grid.
   */
  worldToCell(worldX: number, worldY: number): { row: number; col: number } | null {
    const localX = worldX - this.x;
    const localY = worldY - this.y;
    const col = Math.floor(localX / this.cellSize);
    const row = Math.floor(localY / this.cellSize);
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return null;

    // Inset hitbox check
    const centerX = (col + 0.5) * this.cellSize;
    const centerY = (row + 0.5) * this.cellSize;
    const half = (this.cellSize * HITBOX_RATIO) / 2;
    if (Math.abs(localX - centerX) > half || Math.abs(localY - centerY) > half) return null;

    return { row, col };
  }

  /** World-space center of the cell at (row, col). */
  cellWorld(row: number, col: number): { x: number; y: number } {
    return {
      x: this.x + col * this.cellSize + this.cellSize / 2,
      y: this.y + row * this.cellSize + this.cellSize / 2,
    };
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

  private _populateGrid(level: LevelConfig): void {
    const { cols, rows, cellSize } = this;
    const spawn = new SpawnManager(level);
    const playerIdx = this.playerCell.row * cols + this.playerCell.col;

    // Pick random cell indices for enemies — never on the player cell
    const totalCells = cols * rows;
    const enemyIndices = new Set<number>();
    while (enemyIndices.size < level.enemies.length) {
      const idx = Math.floor(Math.random() * totalCells);
      if (idx !== playerIdx) enemyIndices.add(idx);
    }

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col;
        if (idx === playerIdx) continue; // kept empty for the player

        const cx = col * cellSize + cellSize / 2;
        const cy = row * cellSize + cellSize / 2;

        let tile: Tile;
        if (enemyIndices.has(idx)) {
          const color = ALL_COLORS[Math.floor(Math.random() * ALL_COLORS.length)];
          tile = new Tile(this.scene, cx, cy, cellSize, "burnout", color);
        } else {
          tile = new Tile(this.scene, cx, cy, cellSize, "task", spawn.nextColor());
        }

        this._tiles[row][col] = tile;
        this.add(tile);
      }
    }
  }

  private _drawDebugHitboxes(): void {
    const { cols, rows, cellSize } = this;
    const g = this.scene.add.graphics();
    g.lineStyle(1, 0xff0000, 0.8);

    const size = cellSize * HITBOX_RATIO;
    const offset = (cellSize - size) / 2;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        g.strokeRect(col * cellSize + offset, row * cellSize + offset, size, size);
      }
    }

    this.add(g);
  }
}
