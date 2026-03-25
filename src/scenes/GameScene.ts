import Phaser from "phaser";
import { Grid } from "@/gameobjects/Grid";
import { Player } from "@/gameobjects/Player";
import { ChainManager } from "@/game/ChainManager";
import { ChainRenderer } from "@/game/ChainRenderer";
import type { Position } from "@/game/ChainManager";
import { getLevelConfig } from "@/levels/LevelConfig";
import { isTerminalType } from "@/constants";

export class GameScene extends Phaser.Scene {
  private _grid!: Grid;
  private _player!: Player;
  private _chain!: ChainManager;
  private _chainRenderer!: ChainRenderer;
  /** True while gravity / refill animation is running — blocks new chains. */
  private _isAnimating = false;

  constructor() {
    super({ key: "GameScene" });
  }

  create(): void {
    const { width, height } = this.scale;
    const padding = 24;

    const level = getLevelConfig(1);

    const availW = width - padding * 2;
    const availH = height - padding * 2;

    const cellSize = Math.floor(Math.min(availW / level.cols, availH / level.rows));
    const gridW = cellSize * level.cols;
    const gridH = cellSize * level.rows;

    const x = Math.floor((width - gridW) / 2);
    const y = Math.floor((height - gridH) / 2);

    this._grid = new Grid(this, x, y, gridW, gridH, level);
    this._chain = new ChainManager((row, col) => this._grid.getTile(row, col));

    // Place player at the grid's reserved bottom-left cell
    const { row: pr, col: pc } = this._grid.playerCell;
    const playerWorld = this._grid.cellWorld(pr, pc);
    this._player = new Player(this, playerWorld.x, playerWorld.y, this._grid.cellSize);
    this.add.existing(this._player);

    this._chainRenderer = new ChainRenderer(this);

    // Input
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this._onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this._onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this._onPointerUp, this);
  }

  private _onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this._isAnimating) return;
    const cell = this._grid.worldToCell(pointer.worldX, pointer.worldY);
    if (cell && this._chain.start(cell.row, cell.col)) {
      this._renderChain(this._chain.getPath());
    }
  }

  private _onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this._isAnimating || !pointer.isDown || !this._chain.isActive()) return;
    const cell = this._grid.worldToCell(pointer.worldX, pointer.worldY);
    if (cell && this._chain.extend(cell.row, cell.col)) {
      this._renderChain(this._chain.getPath());
    }
  }

  private async _onPointerUp(): Promise<void> {
    if (!this._chain.isActive()) return;
    const path = this._chain.finish();
    this._chain.clear();
    this._renderChain([]);

    if (path.length === 0) return;

    this._isAnimating = true;

    const firstCell = path[0];
    const isAdjacent = this._isCellAdjacentToPlayer(firstCell);

    // Check if path ends with a terminal tile
    const lastCell = path[path.length - 1];
    const lastTileInfo = this._grid.getTile(lastCell.row, lastCell.col);
    const hasTerminal = lastTileInfo != null && isTerminalType(lastTileInfo.tileType);

    // Task cells = everything except the terminal
    const taskPath = hasTerminal ? path.slice(0, -1) : path;
    const cs = this._grid.cellSize;

    // --- Player walk animation ---

    if (!isAdjacent) {
      // Chain starts far away: pop player into position
      const startWorld = this._grid.cellWorld(firstCell.row, firstCell.col);
      await this._player.teleportTo(startWorld.x, startWorld.y, cs);
    }

    // Build walk steps through task cells
    const walkSteps: Array<{ x: number; y: number; dr: number; dc: number }> = [];

    if (isAdjacent) {
      // First step: player cell → first chain tile
      const fw = this._grid.cellWorld(firstCell.row, firstCell.col);
      const pp = this._grid.currentPlayerCell;
      walkSteps.push({
        x: fw.x,
        y: fw.y,
        dr: firstCell.row - pp.row,
        dc: firstCell.col - pp.col,
      });
      // Remaining task steps
      for (let i = 1; i < taskPath.length; i++) {
        const prev = taskPath[i - 1];
        const curr = taskPath[i];
        const w = this._grid.cellWorld(curr.row, curr.col);
        walkSteps.push({ x: w.x, y: w.y, dr: curr.row - prev.row, dc: curr.col - prev.col });
      }
    } else {
      // Already teleported to firstCell; walk remaining task tiles from there
      for (let i = 1; i < taskPath.length; i++) {
        const prev = taskPath[i - 1];
        const curr = taskPath[i];
        const w = this._grid.cellWorld(curr.row, curr.col);
        walkSteps.push({ x: w.x, y: w.y, dr: curr.row - prev.row, dc: curr.col - prev.col });
      }
    }

    if (walkSteps.length > 0) {
      await this._player.walkSteps(walkSteps, cs);
    }

    // Lunge toward terminal then bounce back
    if (hasTerminal) {
      const termWorld = this._grid.cellWorld(lastCell.row, lastCell.col);
      const lastTaskCell = taskPath[taskPath.length - 1];
      const lastTaskWorld = this._grid.cellWorld(lastTaskCell.row, lastTaskCell.col);
      const dr = lastCell.row - lastTaskCell.row;
      const dc = lastCell.col - lastTaskCell.col;
      await this._player.lungeAndReturn(
        termWorld.x,
        termWorld.y,
        lastTaskWorld.x,
        lastTaskWorld.y,
        cs,
        dr,
        dc
      );
    }

    // Commit: remove tiles, gravity (animated), refill
    await this._grid.commitChain(path);

    this._player.returnToIdle();
    this._isAnimating = false;
  }

  private _isCellAdjacentToPlayer(cell: Position): boolean {
    const player = this._grid.currentPlayerCell;
    const dr = Math.abs(cell.row - player.row);
    const dc = Math.abs(cell.col - player.col);
    return Math.max(dr, dc) === 1;
  }

  private _renderChain(path: Position[]): void {
    const lineOrigin =
      path.length > 0 && this._isCellAdjacentToPlayer(path[0])
        ? this._grid.currentPlayerCell
        : undefined;
    this._chainRenderer.render(
      path,
      (row, col) => this._grid.cellWorld(row, col),
      this._grid.cellSize,
      lineOrigin
    );
  }
}
