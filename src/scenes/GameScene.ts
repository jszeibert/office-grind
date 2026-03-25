import Phaser from "phaser";
import { Grid } from "@/gameobjects/Grid";
import { Player } from "@/gameobjects/Player";
import { ChainManager } from "@/game/ChainManager";
import type { Position } from "@/game/ChainManager";
import { getLevelConfig } from "@/levels/LevelConfig";

export class GameScene extends Phaser.Scene {
  private _grid!: Grid;
  private _player!: Player;
  private _chain!: ChainManager;
  private _chainGraphics!: Phaser.GameObjects.Graphics;
  private _chainMarkers!: Phaser.GameObjects.Container;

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

    // Layers for chain visuals (above all tiles)
    this._chainGraphics = this.add.graphics();
    this._chainMarkers = this.add.container(0, 0);

    // Input
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this._onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this._onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this._onPointerUp, this);
  }

  private _onPointerDown(pointer: Phaser.Input.Pointer): void {
    const cell = this._grid.worldToCell(pointer.worldX, pointer.worldY);
    if (cell && this._chain.start(cell.row, cell.col)) {
      this._renderChain(this._chain.getPath());
    }
  }

  private _onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown || !this._chain.isActive()) return;
    const cell = this._grid.worldToCell(pointer.worldX, pointer.worldY);
    if (cell && this._chain.extend(cell.row, cell.col)) {
      this._renderChain(this._chain.getPath());
    }
  }

  private _onPointerUp(): void {
    if (this._chain.isActive()) {
      // TODO: commit chain (resolve, apply gravity, refill)
      this._chain.clear();
      this._renderChain([]);
    }
  }

  private _renderChain(path: Position[]): void {
    this._chainGraphics.clear();
    this._chainMarkers.removeAll(true);

    if (path.length === 0) return;

    const centers = path.map((p) => this._grid.cellWorld(p.row, p.col));
    const cs = this._grid.cellSize;

    // Line
    this._chainGraphics.lineStyle(6, 0xffdb7d, 0.95);
    this._chainGraphics.beginPath();
    this._chainGraphics.moveTo(centers[0].x, centers[0].y);
    for (const pt of centers) {
      this._chainGraphics.lineTo(pt.x, pt.y);
    }
    this._chainGraphics.strokePath();

    // Dots + numbered markers
    this._chainGraphics.fillStyle(0xffdb7d, 1);
    const dotR = Math.max(6, cs * 0.07);
    const markerR = Math.max(12, cs * 0.13);
    const fontSize = Math.max(14, Math.floor(cs * 0.18));

    for (let i = 0; i < centers.length; i++) {
      const { x, y } = centers[i];

      this._chainGraphics.fillCircle(x, y, dotR);

      const circle = this.add.circle(x, y, markerR, 0x6f3f23, 0.96);
      circle.setStrokeStyle(3, 0xffdf76, 1);

      const label = this.add
        .text(x, y - 1, `${i + 1}`, {
          fontFamily: "Trebuchet MS",
          fontSize: `${fontSize}px`,
          fontStyle: "bold",
          color: "#fff4de",
        })
        .setOrigin(0.5);

      this._chainMarkers.add([circle, label]);
    }
  }
}
