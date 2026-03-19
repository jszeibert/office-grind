import type { TileKind } from "@/constants";
import { BoardState, type BoardCell, type Position } from "@/game/BoardState";

export class ChainManager {
  private readonly board: BoardState;
  private path: Position[] = [];
  private requiredKind: TileKind | null = null;
  private pendingColorSwitch = false;

  constructor(board: BoardState) {
    this.board = board;
  }

  getPath(): Position[] {
    return this.path.map((position) => ({ ...position }));
  }

  clear(): void {
    this.path = [];
    this.requiredKind = null;
    this.pendingColorSwitch = false;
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
    this.pendingColorSwitch = false;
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
      this.rebuildChainRequirements();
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
    this.updateRequirementsAfterAdd(candidate);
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
        return this.pendingColorSwitch || cell.tileType === this.requiredKind;
      case "wildcard":
        return this.path.length >= 1;
      case "burnout":
        return (
          this.path.length >= 1 && (this.pendingColorSwitch || cell.tileType === this.requiredKind)
        );
      case "island":
        return this.path.length >= 1;
    }
  }

  private updateRequirementsAfterAdd(cell: BoardCell): void {
    if (!cell) {
      return;
    }

    switch (cell.kind) {
      case "wildcard":
        this.pendingColorSwitch = true;
        break;
      case "tile":
      case "burnout":
        if (this.pendingColorSwitch) {
          this.requiredKind = cell.tileType;
          this.pendingColorSwitch = false;
        }
        break;
      case "island":
        this.pendingColorSwitch = false;
        break;
    }
  }

  private rebuildChainRequirements(): void {
    if (this.path.length === 0) {
      this.requiredKind = null;
      this.pendingColorSwitch = false;
      return;
    }

    const firstCell = this.board.getCell(this.path[0].row, this.path[0].col);
    if (!firstCell || firstCell.kind !== "tile") {
      this.requiredKind = null;
      this.pendingColorSwitch = false;
      return;
    }

    this.requiredKind = firstCell.tileType;
    this.pendingColorSwitch = false;

    for (let index = 1; index < this.path.length; index += 1) {
      const cell = this.board.getCell(this.path[index].row, this.path[index].col);
      this.updateRequirementsAfterAdd(cell);
    }
  }
}

function isTerminalCell(cell: BoardCell): boolean {
  return Boolean(cell && (cell.kind === "burnout" || cell.kind === "island"));
}
