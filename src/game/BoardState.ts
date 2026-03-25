import type { TileColor, TileType } from "@/constants";
import { isTerminalType, ALL_COLORS } from "@/constants";
import type { LevelConfig } from "@/levels/LevelConfig";
import { SpawnManager } from "@/game/SpawnManager";
import type { TileInfo, Position } from "@/game/ChainManager";

// ---------------------------------------------------------------------------
// Cell data types — no Phaser dependency
// ---------------------------------------------------------------------------

interface CellBase {
  readonly uid: number;
}

export interface TaskCell extends CellBase {
  readonly type: "task";
  readonly color: TileColor;
}

export interface BurnoutCell extends CellBase {
  readonly type: "burnout";
  readonly color: TileColor;
  hp: number;
  readonly maxHp: number;
}

export interface VacationCell extends CellBase {
  readonly type: "vacation";
  hp: number;
  readonly maxHp: number;
}

export interface CookieCell extends CellBase {
  readonly type: "cookie";
}

export type BoardCell = TaskCell | BurnoutCell | VacationCell | CookieCell | null;

// ---------------------------------------------------------------------------
// Commit result — everything Grid needs to animate the turn
// ---------------------------------------------------------------------------

export interface MovementInfo {
  uid: number;
  from: Position;
  to: Position;
}

export interface SpawnInfo {
  uid: number;
  row: number;
  col: number;
  type: TileType;
  color: TileColor | null;
  hp?: number;
}

export interface CommitResult {
  /** Where the player ends up (last task tile in the chain). */
  playerCell: Position;
  /** True when a burnout was reduced to 0 hp and removed. */
  burnoutDefeated: boolean;
  /** UIDs destroyed this turn (task tiles collected + defeated terminals). */
  removed: number[];
  /** Cells that fell to a new row due to gravity. */
  movements: MovementInfo[];
  /** New task tiles spawned to fill empty slots. */
  spawned: SpawnInfo[];
}

// ---------------------------------------------------------------------------

const FALLING_TYPES = new Set<TileType>(["task", "cookie"]);

export class BoardState {
  readonly cols: number;
  readonly rows: number;

  private _grid: BoardCell[][];
  private _playerCell: Position;
  private _spawn: SpawnManager;
  private _nextUid = 1;

  constructor(level: LevelConfig) {
    this.cols = level.cols;
    this.rows = level.rows;
    this._spawn = new SpawnManager(level);
    this._playerCell = { row: level.rows - 1, col: 0 };
    this._grid = Array.from({ length: level.rows }, () => Array<BoardCell>(level.cols).fill(null));
    this._fillInitialGrid(level);
  }

  // ---------------------------------------------------------------------------
  // Public read API (no mutation)
  // ---------------------------------------------------------------------------

  get playerCell(): Position {
    return { ...this._playerCell };
  }

  getCell(row: number, col: number): BoardCell {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
    return this._grid[row][col];
  }

  /** Adapter for ChainManager's TileGetter — returns the shape ChainManager expects. */
  getTileInfo(row: number, col: number): TileInfo | null {
    const cell = this.getCell(row, col);
    if (!cell) return null;
    const color = cell.type === "task" || cell.type === "burnout" ? cell.color : null;
    return { tileType: cell.type, color };
  }

  // ---------------------------------------------------------------------------
  // Commit — synchronous, pure logic; no Phaser involved
  // ---------------------------------------------------------------------------

  commitChain(path: Position[]): CommitResult | null {
    if (path.length === 0) return null;

    const last = path[path.length - 1];
    const lastCell = this._grid[last.row]?.[last.col];
    const isTerminal = lastCell != null && isTerminalType(lastCell.type);

    const taskPath = isTerminal ? path.slice(0, -1) : [...path];
    if (taskPath.length === 0) return null;

    const removed: number[] = [];
    let burnoutDefeated = false;

    // Remove collected task tiles
    for (const pos of taskPath) {
      const cell = this._grid[pos.row][pos.col];
      if (cell) {
        removed.push(cell.uid);
        this._grid[pos.row][pos.col] = null;
      }
    }

    // Hit terminal (burnout or vacation)
    if (isTerminal && lastCell && (lastCell.type === "burnout" || lastCell.type === "vacation")) {
      lastCell.hp -= taskPath.length;
      if (lastCell.hp <= 0) {
        removed.push(lastCell.uid);
        this._grid[last.row][last.col] = null;
        burnoutDefeated = lastCell.type === "burnout";
      }
    }

    // Move player to last task tile
    this._playerCell = { ...taskPath[taskPath.length - 1] };

    const movements = this._applyGravity();
    const spawned = this._refill();

    return {
      playerCell: { ...this._playerCell },
      burnoutDefeated,
      removed,
      movements,
      spawned,
    };
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private _fillInitialGrid(level: LevelConfig): void {
    const playerIdx = this._playerCell.row * this.cols + this._playerCell.col;

    // Assign each enemy a unique random cell
    const pickedIndices = new Set<number>();
    const enemySlots: Array<{ row: number; col: number; hp: number }> = [];
    for (const enemy of level.enemies) {
      let idx: number;
      do {
        idx = Math.floor(Math.random() * this.cols * this.rows);
      } while (pickedIndices.has(idx) || idx === playerIdx);
      pickedIndices.add(idx);
      enemySlots.push({ row: Math.floor(idx / this.cols), col: idx % this.cols, hp: enemy.hp });
    }
    const enemyMap = new Map(enemySlots.map((e) => [e.row * this.cols + e.col, e.hp]));

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const idx = row * this.cols + col;
        if (idx === playerIdx) continue;

        if (enemyMap.has(idx)) {
          const color = ALL_COLORS[Math.floor(Math.random() * ALL_COLORS.length)];
          const hp = enemyMap.get(idx)!;
          this._grid[row][col] = { uid: this._newUid(), type: "burnout", color, hp, maxHp: hp };
        } else {
          const color = this._spawn.nextColor();
          this._grid[row][col] = { uid: this._newUid(), type: "task", color };
        }
      }
    }
  }

  /** Column-based gravity: pack falling tiles to the bottom of each free segment. */
  private _applyGravity(): MovementInfo[] {
    const movements: MovementInfo[] = [];
    const { cols, rows } = this;

    for (let col = 0; col < cols; col++) {
      let bottom = rows - 1;

      while (bottom >= 0) {
        if (this._isBlocking(bottom, col)) {
          bottom--;
          continue;
        }

        let top = bottom;
        while (top >= 0 && !this._isBlocking(top, col)) top--;
        top++; // first non-blocking row in segment

        // Collect falling cells (bottom → top)
        const falling: Array<{ cell: NonNullable<BoardCell>; fromRow: number }> = [];
        for (let r = bottom; r >= top; r--) {
          const cell = this._grid[r][col];
          if (cell && FALLING_TYPES.has(cell.type)) {
            falling.push({ cell, fromRow: r });
          }
        }

        // Pack to bottom
        let fi = 0;
        for (let r = bottom; r >= top; r--) {
          if (fi < falling.length) {
            const { cell, fromRow } = falling[fi++];
            this._grid[r][col] = cell;
            if (fromRow !== r) {
              movements.push({ uid: cell.uid, from: { row: fromRow, col }, to: { row: r, col } });
            }
          } else {
            this._grid[r][col] = null;
          }
        }

        bottom = top - 1;
      }
    }

    return movements;
  }

  /** Fill every empty non-blocking cell with a new task tile. */
  private _refill(): SpawnInfo[] {
    const spawned: SpawnInfo[] = [];
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (this._isBlocking(row, col) || this._grid[row][col] !== null) continue;
        const color = this._spawn.nextColor();
        const uid = this._newUid();
        this._grid[row][col] = { uid, type: "task", color };
        spawned.push({ uid, row, col, type: "task", color });
      }
    }
    return spawned;
  }

  /** A cell blocks gravity and refill if it is a terminal tile or the player's current cell. */
  private _isBlocking(row: number, col: number): boolean {
    if (row === this._playerCell.row && col === this._playerCell.col) return true;
    const cell = this._grid[row][col];
    return cell !== null && isTerminalType(cell.type);
  }

  private _newUid(): number {
    return this._nextUid++;
  }
}
