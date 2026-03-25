import type { TileColor, TileType } from "@/constants";

export interface Position {
  row: number;
  col: number;
}

export interface TileInfo {
  tileType: TileType;
  color: TileColor | null;
}

type TileGetter = (row: number, col: number) => TileInfo | null;

/**
 * Pure TypeScript — no Phaser imports.
 *
 * Manages the player's chain path on the grid.
 *
 * Chain rules:
 *  - A chain must start on a "task" tile — that tile's color becomes the required color.
 *  - Each subsequent tile must share that color (unless a "cookie" triggered a color switch).
 *  - "cookie" sets pendingColorSwitch — the next tile (task or burnout) becomes the new color.
 *  - "burnout" and "vacation" are terminal — they can be added as the last tile but the chain
 *    cannot continue past them.
 *  - Backtracking (moving pointer to the previous tile) removes the last tile.
 *  - Revisiting any earlier tile in the path is not allowed.
 */
export class ChainManager {
  private path: Position[] = [];
  private requiredColor: TileColor | null = null;
  private pendingColorSwitch = false;
  private readonly getTile: TileGetter;

  constructor(getTile: TileGetter) {
    this.getTile = getTile;
  }

  getPath(): Position[] {
    return this.path.map((p) => ({ ...p }));
  }

  isActive(): boolean {
    return this.path.length > 0;
  }

  clear(): void {
    this.path = [];
    this.requiredColor = null;
    this.pendingColorSwitch = false;
  }

  /** Start a new chain at (row, col). Only succeeds on a "task" tile. */
  start(row: number, col: number): boolean {
    const tile = this.getTile(row, col);
    if (!tile || tile.tileType !== "task") return false;

    this.path = [{ row, col }];
    this.requiredColor = tile.color;
    this.pendingColorSwitch = false;
    return true;
  }

  /**
   * Extend the chain to (row, col).
   * Returns true if the path changed (added or backtracked).
   */
  extend(row: number, col: number): boolean {
    if (!this.requiredColor || this.path.length === 0) return false;

    const last = this.path[this.path.length - 1];
    if (last.row === row && last.col === col) return false;
    if (!this._isAdjacent(last, { row, col })) return false;

    // Backtrack: pointer moved back to the previous tile
    const previous = this.path[this.path.length - 2];
    if (previous && previous.row === row && previous.col === col) {
      this.path.pop();
      this._rebuildRequirements();
      return true;
    }

    // No revisiting
    if (this.path.some((p) => p.row === row && p.col === col)) return false;

    // Can't continue past a terminal tile
    const lastTile = this.getTile(last.row, last.col);
    if (lastTile && this._isTerminal(lastTile)) return false;

    const tile = this.getTile(row, col);
    if (!tile || !this._canAdd(tile)) return false;

    this.path.push({ row, col });
    this._updateAfterAdd(tile);
    return true;
  }

  /** Returns the finalized path (same as getPath). */
  finish(): Position[] {
    return this.getPath();
  }

  // ---------------------------------------------------------------------------

  private _canAdd(tile: TileInfo): boolean {
    switch (tile.tileType) {
      case "task":
        return this.pendingColorSwitch || tile.color === this.requiredColor;
      case "cookie":
        return this.path.length >= 1;
      case "burnout":
        return (
          this.path.length >= 1 && (this.pendingColorSwitch || tile.color === this.requiredColor)
        );
      case "vacation":
        return this.path.length >= 1;
    }
  }

  private _updateAfterAdd(tile: TileInfo): void {
    switch (tile.tileType) {
      case "cookie":
        this.pendingColorSwitch = true;
        break;
      case "task":
      case "burnout":
        if (this.pendingColorSwitch) {
          this.requiredColor = tile.color;
          this.pendingColorSwitch = false;
        }
        break;
      case "vacation":
        this.pendingColorSwitch = false;
        break;
    }
  }

  /** Recalculate requiredColor after a backtrack. */
  private _rebuildRequirements(): void {
    if (this.path.length === 0) {
      this.requiredColor = null;
      this.pendingColorSwitch = false;
      return;
    }

    const first = this.getTile(this.path[0].row, this.path[0].col);
    if (!first || first.tileType !== "task") {
      this.requiredColor = null;
      this.pendingColorSwitch = false;
      return;
    }

    this.requiredColor = first.color;
    this.pendingColorSwitch = false;

    for (let i = 1; i < this.path.length; i++) {
      const tile = this.getTile(this.path[i].row, this.path[i].col);
      if (tile) this._updateAfterAdd(tile);
    }
  }

  private _isTerminal(tile: TileInfo): boolean {
    return tile.tileType === "burnout" || tile.tileType === "vacation";
  }

  private _isAdjacent(a: Position, b: Position): boolean {
    return Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col)) === 1;
  }
}
