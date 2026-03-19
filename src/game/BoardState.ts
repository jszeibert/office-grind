import {
  HEALING_TILE_KINDS,
  MAX_HP,
  SCORE_FACTOR,
  WILDCARD_CHAIN_THRESHOLD,
  type TileKind,
} from "@/constants";
import type { LevelConfig } from "@/levels/LevelConfig";
import { SpawnManager } from "@/game/SpawnManager";

export interface Position {
  row: number;
  col: number;
}

interface CellBase {
  uid: number;
}

export interface TileCell extends CellBase {
  kind: "tile";
  tileType: TileKind;
}

export interface WildcardCell extends CellBase {
  kind: "wildcard";
}

export interface BurnoutCell extends CellBase {
  kind: "burnout";
  tileType: TileKind;
  hp: number;
  maxHp: number;
}

export interface IslandCell extends CellBase {
  kind: "island";
  hp: number;
  maxHp: number;
}

export type BoardCell = TileCell | WildcardCell | BurnoutCell | IslandCell | null;

export interface BoardSnapshot {
  cols: number;
  rows: number;
  grid: BoardCell[][];
  hero: Position;
  hp: number;
  maxHp: number;
  score: number;
  moves: number;
  longestChain: number;
  stats: Record<TileKind, number>;
  burnoutCount: number;
  islandActive: boolean;
  islandHp: number | null;
}

export interface CommitResult {
  path: Position[];
  heroBefore: Position;
  heroAfter: Position;
  hp: number;
  score: number;
  scoreGained: number;
  gameOver: boolean;
  levelComplete: boolean;
  islandSpawned: boolean;
  burnoutDefeated: boolean;
  movements: Array<{ uid: number; from: Position; to: Position }>;
  spawns: Array<{ uid: number; to: Position }>;
}

type MovementRecord = { uid: number; from: Position; to: Position };
type SpawnRecord = { uid: number; to: Position };

const FALLING_KINDS = new Set<NonNullable<BoardCell>["kind"]>(["tile", "wildcard"]);

export class BoardState {
  readonly cols: number;
  readonly rows: number;
  readonly level: LevelConfig;

  private readonly spawnManager: SpawnManager;
  private readonly statsByType: Record<TileKind, number>;
  private grid: BoardCell[][];
  private hero: Position;
  private nextUid = 1;
  private hp = MAX_HP;
  private score = 0;
  private moves = 0;
  private longestChain = 0;
  private islandActive = false;
  private burnoutCount = 0;

  constructor(level: LevelConfig) {
    this.level = level;
    this.cols = level.boardCols;
    this.rows = level.boardRows;
    this.spawnManager = new SpawnManager(level);
    this.hero = { row: this.rows - 1, col: 0 };
    this.grid = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => null)
    );
    this.statsByType = {
      email: 0,
      meeting: 0,
      coffee: 0,
      socialising: 0,
      filing: 0,
      bathroom: 0,
    };

    this.fillInitialGrid();
    this.spawnInitialBurnouts();
  }

  getHero(): Position {
    return { ...this.hero };
  }

  getCell(row: number, col: number): BoardCell {
    if (!this.inBounds(row, col)) {
      return null;
    }

    return this.grid[row][col];
  }

  inBounds(row: number, col: number): boolean {
    return row >= 0 && row < this.rows && col >= 0 && col < this.cols;
  }

  isHeroPosition(row: number, col: number): boolean {
    return this.hero.row === row && this.hero.col === col;
  }

  isAdjacent(a: Position, b: Position): boolean {
    return (
      Math.abs(a.row - b.row) <= 1 &&
      Math.abs(a.col - b.col) <= 1 &&
      !(a.row === b.row && a.col === b.col)
    );
  }

  remainingBurnouts(): number {
    return this.burnoutCount;
  }

  createSnapshot(): BoardSnapshot {
    const islandCell = this.findIslandCell();

    return {
      cols: this.cols,
      rows: this.rows,
      grid: this.grid.map((row) => row.map((cell) => cloneCell(cell))),
      hero: { ...this.hero },
      hp: this.hp,
      maxHp: MAX_HP,
      score: this.score,
      moves: this.moves,
      longestChain: this.longestChain,
      stats: { ...this.statsByType },
      burnoutCount: this.burnoutCount,
      islandActive: this.islandActive,
      islandHp: islandCell?.hp ?? null,
    };
  }

  commitChain(path: Position[]): CommitResult {
    const heroBefore = { ...this.hero };
    const last = path[path.length - 1];
    const lastCell = last ? this.getCell(last.row, last.col) : null;
    const chainPositions = isTerminalCell(lastCell) ? path.slice(0, -1) : path.slice();
    const terminalPosition = isTerminalCell(lastCell) ? last : null;

    let burnoutDefeated = false;
    let islandSpawned = false;
    let levelComplete = false;
    const movements: MovementRecord[] = [];
    const spawns: SpawnRecord[] = [];
    this.moves += 1;
    this.longestChain = Math.max(this.longestChain, chainPositions.length);

    for (const position of chainPositions) {
      const cell = this.getCell(position.row, position.col);
      if (!cell) {
        continue;
      }

      if (cell.kind === "tile") {
        this.applyTileEffect(cell.tileType);
        this.statsByType[cell.tileType] += 1;
      }

      if (cell.kind === "wildcard") {
        this.hp = Math.min(MAX_HP, this.hp + 5);
      }

      this.grid[position.row][position.col] = null;
    }

    const chainScore = chainPositions.length * chainPositions.length * SCORE_FACTOR;
    this.score += chainScore;

    if (terminalPosition && lastCell?.kind === "burnout") {
      lastCell.hp -= chainPositions.length;
      if (lastCell.hp <= 0) {
        this.grid[terminalPosition.row][terminalPosition.col] = null;
        this.burnoutCount -= 1;
        burnoutDefeated = true;
        this.hp = MAX_HP;
      }
    }

    if (terminalPosition && lastCell?.kind === "island") {
      lastCell.hp -= chainPositions.length;
      if (lastCell.hp <= 0) {
        this.grid[terminalPosition.row][terminalPosition.col] = null;
        this.islandActive = false;
        levelComplete = true;
      }
    }

    this.hero =
      chainPositions.length > 0 ? { ...chainPositions[chainPositions.length - 1] } : heroBefore;

    this.applyGravity(movements);

    if (!levelComplete && chainPositions.length >= WILDCARD_CHAIN_THRESHOLD) {
      this.spawnWildcard(spawns);
    }

    if (!levelComplete && this.burnoutCount === 0 && !this.islandActive) {
      islandSpawned = this.spawnIsland(spawns);
    }

    this.fillEmptyCells(spawns);
    const gameOver = this.hp <= 0;

    return {
      path: path.map((position) => ({ ...position })),
      heroBefore,
      heroAfter: { ...this.hero },
      hp: this.hp,
      score: this.score,
      scoreGained: chainScore,
      gameOver,
      levelComplete,
      islandSpawned,
      burnoutDefeated,
      movements,
      spawns,
    };
  }

  private fillInitialGrid(): void {
    for (let row = 0; row < this.rows; row += 1) {
      for (let col = 0; col < this.cols; col += 1) {
        if (this.isHeroPosition(row, col)) {
          this.grid[row][col] = null;
          continue;
        }

        this.grid[row][col] = this.createNormalTile();
      }
    }
  }

  private spawnInitialBurnouts(): void {
    for (let index = 0; index < this.level.burnoutCount; index += 1) {
      const position = this.pickRandomReplaceableCell();
      if (!position) {
        break;
      }

      const cell = this.grid[position.row][position.col];
      const tileType = cell && cell.kind === "tile" ? cell.tileType : this.spawnManager.nextTile();
      this.grid[position.row][position.col] = {
        uid: this.nextCellUid(),
        kind: "burnout",
        tileType,
        hp: this.level.burnoutHp,
        maxHp: this.level.burnoutHp,
      };
      this.burnoutCount += 1;
    }
  }

  private createNormalTile(): TileCell {
    return {
      uid: this.nextCellUid(),
      kind: "tile",
      tileType: this.spawnManager.nextTile(),
    };
  }

  private applyTileEffect(tileType: TileKind): void {
    const delta = HEALING_TILE_KINDS.has(tileType) ? 1 : -1;
    this.hp = Math.max(0, Math.min(MAX_HP, this.hp + delta));
  }

  private applyGravity(movements: MovementRecord[]): void {
    for (let col = 0; col < this.cols; col += 1) {
      let segmentBottom = this.rows - 1;

      while (segmentBottom >= 0) {
        if (this.isBlockingCell(segmentBottom, col)) {
          segmentBottom -= 1;
          continue;
        }

        let segmentTop = segmentBottom;
        while (segmentTop >= 0 && !this.isBlockingCell(segmentTop, col)) {
          segmentTop -= 1;
        }

        this.collapseSegment(col, segmentTop + 1, segmentBottom, movements);
        segmentBottom = segmentTop - 1;
      }
    }
  }

  private collapseSegment(
    col: number,
    topRow: number,
    bottomRow: number,
    movements: MovementRecord[]
  ): void {
    const fallingCells: Array<{ cell: Exclude<BoardCell, null>; fromRow: number }> = [];

    for (let row = bottomRow; row >= topRow; row -= 1) {
      const cell = this.grid[row][col];
      if (cell && FALLING_KINDS.has(cell.kind)) {
        fallingCells.push({ cell, fromRow: row });
      }
    }

    let pointer = 0;
    for (let row = bottomRow; row >= topRow; row -= 1) {
      const nextCell = pointer < fallingCells.length ? fallingCells[pointer] : null;
      this.grid[row][col] = nextCell?.cell ?? null;

      if (nextCell && nextCell.fromRow !== row) {
        movements.push({
          uid: nextCell.cell.uid,
          from: { row: nextCell.fromRow, col },
          to: { row, col },
        });
      }

      pointer += 1;
    }
  }

  private fillEmptyCells(spawns: SpawnRecord[]): void {
    for (let row = 0; row < this.rows; row += 1) {
      for (let col = 0; col < this.cols; col += 1) {
        if (this.isHeroPosition(row, col)) {
          this.grid[row][col] = null;
          continue;
        }

        if (this.grid[row][col] === null) {
          const cell = this.createNormalTile();
          this.grid[row][col] = cell;
          spawns.push({ uid: cell.uid, to: { row, col } });
        }
      }
    }
  }

  private spawnWildcard(spawns: SpawnRecord[]): void {
    const position = this.pickRandomReplaceableCell();
    if (!position) {
      return;
    }

    const cell: WildcardCell = { uid: this.nextCellUid(), kind: "wildcard" };
    this.grid[position.row][position.col] = cell;
    spawns.push({ uid: cell.uid, to: { ...position } });
  }

  private spawnIsland(spawns: SpawnRecord[]): boolean {
    const position = this.pickRandomReplaceableCell();
    if (!position) {
      return false;
    }

    const cell: IslandCell = {
      uid: this.nextCellUid(),
      kind: "island",
      hp: this.level.islandHp,
      maxHp: this.level.islandHp,
    };
    this.grid[position.row][position.col] = cell;
    this.islandActive = true;
    spawns.push({ uid: cell.uid, to: { ...position } });
    return true;
  }

  private pickRandomReplaceableCell(): Position | null {
    const candidates: Position[] = [];

    for (let row = 0; row < this.rows; row += 1) {
      for (let col = 0; col < this.cols; col += 1) {
        const cell = this.grid[row][col];
        if (this.isHeroPosition(row, col)) {
          continue;
        }
        if (cell && cell.kind === "tile") {
          candidates.push({ row, col });
        }
      }
    }

    if (candidates.length === 0) {
      return null;
    }

    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private nextCellUid(): number {
    const uid = this.nextUid;
    this.nextUid += 1;
    return uid;
  }

  private isBlockingCell(row: number, col: number): boolean {
    if (this.isHeroPosition(row, col)) {
      return true;
    }

    const cell = this.grid[row][col];
    return Boolean(cell && (cell.kind === "burnout" || cell.kind === "island"));
  }

  private findIslandCell(): IslandCell | null {
    for (const row of this.grid) {
      for (const cell of row) {
        if (cell?.kind === "island") {
          return cell;
        }
      }
    }

    return null;
  }
}

function cloneCell(cell: BoardCell): BoardCell {
  if (!cell) {
    return null;
  }

  return { ...cell };
}

function isTerminalCell(cell: BoardCell): cell is BurnoutCell | IslandCell {
  return Boolean(cell && (cell.kind === "burnout" || cell.kind === "island"));
}
