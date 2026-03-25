import Phaser from "phaser";
import { Tile } from "@/gameobjects/Tile";
import { BoardState } from "@/game/BoardState";
import type { CommitResult } from "@/game/BoardState";
import { GravityAnimator } from "@/game/GravityAnimator";
import type { LevelConfig } from "@/levels/LevelConfig";
import type { TileInfo, Position } from "@/game/ChainManager";
import { DEBUG, HITBOX_RATIO } from "@/constants";

export type { CommitResult };

/**
 * Visual board grid — a thin Phaser layer over BoardState.
 *
 * Responsibilities:
 *   - Draw the static board background (once)
 *   - Own Phaser Tile objects, keyed by uid from BoardState
 *   - Translate world-space pointer events to grid cells (diamond hitbox)
 *   - Orchestrate commit turns: call BoardState → animate results
 *
 * No game logic lives here. BoardState is the single source of truth.
 */
export class Grid extends Phaser.GameObjects.Container {
  readonly cols: number;
  readonly rows: number;
  readonly cellSize: number;

  /** Starting cell reserved for the player (bottom-left). Constant. */
  readonly playerCell: Position;

  private readonly _board: BoardState;
  private readonly _tileMap: Map<number, Tile> = new Map();
  private readonly _gravity: GravityAnimator;
  private _debugGraphics: Phaser.GameObjects.Graphics | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    level: LevelConfig,
  ) {
    super(scene, x, y);

    this.cols = level.cols;
    this.rows = level.rows;
    this.cellSize = Math.floor(Math.min(width / level.cols, height / level.rows));

    this._board = new BoardState(level);
    this._gravity = new GravityAnimator(scene, this.cellSize);
    this.playerCell = this._board.playerCell;

    this._drawBackground();
    this._createInitialTiles();

    scene.add.existing(this);
    if (DEBUG) this._drawDebugHitboxes();
  }

  // ---------------------------------------------------------------------------
  // Public read API
  // ---------------------------------------------------------------------------

  /** Current logical position of the player — delegates to BoardState. */
  get currentPlayerCell(): Position {
    return this._board.playerCell;
  }

  /** TileInfo at (row, col) for ChainManager. */
  getTile(row: number, col: number): TileInfo | null {
    return this._board.getTileInfo(row, col);
  }

  /**
   * Convert a world-space pointer position to a grid cell using a
   * diamond (45°-rotated) hitbox — dead zones are exactly at tile corners.
   */
  worldToCell(worldX: number, worldY: number): { row: number; col: number } | null {
    const localX = worldX - this.x;
    const localY = worldY - this.y;
    const col = Math.floor(localX / this.cellSize);
    const row = Math.floor(localY / this.cellSize);
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return null;

    const centerX = (col + 0.5) * this.cellSize;
    const centerY = (row + 0.5) * this.cellSize;
    const radius = ((this.cellSize * HITBOX_RATIO) / 2) * Math.SQRT2;
    if (Math.abs(localX - centerX) + Math.abs(localY - centerY) > radius) return null;

    return { row, col };
  }

  /** World-space center of the cell at (row, col). */
  cellWorld(row: number, col: number): { x: number; y: number } {
    return {
      x: this.x + col * this.cellSize + this.cellSize / 2,
      y: this.y + row * this.cellSize + this.cellSize / 2,
    };
  }

  // ---------------------------------------------------------------------------
  // Commit turn — orchestrates Board logic + visual animation
  // ---------------------------------------------------------------------------

  /**
   * 1. Ask BoardState to commit (synchronous logic: gravity, spawn).
   * 2. Destroy removed Tile objects.
   * 3. Animate tile falls (GravityAnimator).
   * 4. Instantiate new Tile objects for spawned cells.
   */
  async commitChain(path: Position[]): Promise<CommitResult | null> {
    const result = this._board.commitChain(path);
    if (!result) return null;

    // Remove visuals for collected / defeated tiles
    for (const uid of result.removed) {
      const tile = this._tileMap.get(uid);
      if (tile) {
        this.remove(tile, true);
        this._tileMap.delete(uid);
      }
    }

    // Animate gravity
    await this._gravity.animate(result.movements, this._tileMap);

    // Create visuals for new spawned tiles
    for (const s of result.spawned) {
      const cx = s.col * this.cellSize + this.cellSize / 2;
      const cy = s.row * this.cellSize + this.cellSize / 2;
      const tile = new Tile(
        this.scene,
        cx,
        cy,
        this.cellSize,
        s.type,
        s.color ?? undefined,
        s.hp,
      );
      this._tileMap.set(s.uid, tile);
      this.add(tile);
    }

    return result;
  }

  // ---------------------------------------------------------------------------
  // Private — visual setup
  // ---------------------------------------------------------------------------

  private _drawBackground(): void {
    const { cols, rows, cellSize } = this;
    const gridW = cellSize * cols;
    const gridH = cellSize * rows;
    const g = new Phaser.GameObjects.Graphics(this.scene);

    // Warm brown backdrop
    g.fillStyle(0x4a2a24, 0.9);
    g.lineStyle(3, 0x7e5a4c, 1);
    g.fillRoundedRect(-10, -10, gridW + 20, gridH + 20, 24);
    g.strokeRoundedRect(-10, -10, gridW + 20, gridH + 20, 24);

    // Alternating cell shading
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        g.fillStyle((row + col) % 2 === 0 ? 0x2a1a17 : 0x241613, 0.8);
        g.fillRoundedRect(
          col * cellSize + 3,
          row * cellSize + 3,
          cellSize - 6,
          cellSize - 6,
          14,
        );
      }
    }

    this.add(g);
  }

  /** Instantiate Tile visuals for the initial board state from BoardState. */
  private _createInitialTiles(): void {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cell = this._board.getCell(row, col);
        if (!cell) continue;

        const cx = col * this.cellSize + this.cellSize / 2;
        const cy = row * this.cellSize + this.cellSize / 2;
        const color = "color" in cell ? cell.color : undefined;
        const hp = "hp" in cell ? cell.hp : undefined;
        const tile = new Tile(this.scene, cx, cy, this.cellSize, cell.type, color, hp);
        this._tileMap.set(cell.uid, tile);
        this.add(tile);
      }
    }
  }

  /**
   * Draws diamond hitbox outlines once at startup as a scene-level overlay.
   * Static — never redrawn.
   */
  private _drawDebugHitboxes(): void {
    if (this._debugGraphics) return;
    const g = this.scene.add.graphics();
    g.setDepth(999);
    g.lineStyle(1, 0xff0000, 0.8);

    const { cols, rows, cellSize } = this;
    const r = ((cellSize * HITBOX_RATIO) / 2) * Math.SQRT2;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const cx = this.x + col * cellSize + cellSize / 2;
        const cy = this.y + row * cellSize + cellSize / 2;
        g.strokePoints(
          [
            { x: cx, y: cy - r },
            { x: cx + r, y: cy },
            { x: cx, y: cy + r },
            { x: cx - r, y: cy },
          ],
          true,
        );
      }
    }

    this._debugGraphics = g;
  }
}
