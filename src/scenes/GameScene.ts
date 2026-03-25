import Phaser from "phaser";
import { Grid } from "@/gameobjects/Grid";

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: "GameScene" });
  }

  create(): void {
    const { width, height } = this.scale;
    const cols = 8;
    const rows = 8;
    const padding = 24;

    // Available area (leave padding on all sides)
    const availW = width - padding * 2;
    const availH = height - padding * 2;

    // Compute actual grid dimensions (Grid will snap cellSize to integer)
    const cellSize = Math.floor(Math.min(availW / cols, availH / rows));
    const gridW = cellSize * cols;
    const gridH = cellSize * rows;

    // Centre in the viewport
    const x = Math.floor((width - gridW) / 2);
    const y = Math.floor((height - gridH) / 2);

    new Grid(this, x, y, gridW, gridH, cols, rows);
  }
}
