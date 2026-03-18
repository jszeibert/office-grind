import type { TileKind } from "@/constants";
import { BoardState, type BoardCell, type Position } from "@/game/BoardState";

export class ChainManager {
  private readonly board: BoardState;
  private path: Position[] = [];
  private requiredKind: TileKind | null = null;

  constructor(board: BoardState) {
    this.board = board;
  }

  getPath(): Position[] {
    return this.path.map((position) => ({ ...position }));
  }

  clear(): void {
    this.path = [];
    this.requiredKind = null;
  }

  start(position: Position): boolean {
    const hero = this.board.getHero();
    const cell = this.board.getCell(position.row, position.col);

    if (
      !this.board.inBounds(position.row, position.col) ||
      !this.board.isAdjacent(hero, position)
    ) {
      return false;
    }

    if (!cell || cell.kind !== "tile") {
      return false;
    }

    this.path = [{ ...position }];
    this.requiredKind = cell.tileType;
    return true;
  }

  extend(position: Position): boolean {
    if (!this.requiredKind || this.path.length === 0) {
      return false;
    }

    const last = this.path[this.path.length - 1];
    if (last.row === position.row && last.col === position.col) {
      return false;
    }

    if (
      !this.board.inBounds(position.row, position.col) ||
      !this.board.isAdjacent(last, position)
    ) {
      return false;
    }

    const previous = this.path[this.path.length - 2];
    if (previous && previous.row === position.row && previous.col === position.col) {
      this.path.pop();
      if (this.path.length === 0) {
        this.requiredKind = null;
      }
      return true;
    }

    if (this.path.some((entry) => entry.row === position.row && entry.col === position.col)) {
      return false;
    }

    const currentLastCell = this.board.getCell(last.row, last.col);
    if (isTerminalCell(currentLastCell)) {
      return false;
    }

    const candidate = this.board.getCell(position.row, position.col);
    if (!candidate || !this.canAddCell(candidate)) {
      return false;
    }

    this.path.push({ ...position });
    return true;
  }

  finish(): Position[] {
    return this.getPath();
  }

  private canAddCell(cell: BoardCell): boolean {
    if (!cell || !this.requiredKind) {
      return false;
    }

    switch (cell.kind) {
      case "tile":
        return cell.tileType === this.requiredKind;
      case "wildcard":
        return this.path.length >= 1;
      case "burnout":
        return this.path.length >= 1 && cell.tileType === this.requiredKind;
      case "island":
        return this.path.length >= 1;
    }
  }
}

function isTerminalCell(cell: BoardCell): boolean {
  return Boolean(cell && (cell.kind === "burnout" || cell.kind === "island"));
}
