import Phaser from "phaser";
import type { Position } from "@/game/ChainManager";

type CellWorldFn = (row: number, col: number) => { x: number; y: number };

/**
 * Renders the active chain path as a gold line with numbered dot markers.
 * Owns the Graphics and Container objects — add nothing manually to the scene.
 */
export class ChainRenderer {
  private readonly _graphics: Phaser.GameObjects.Graphics;
  private readonly _markers: Phaser.GameObjects.Container;
  private readonly _scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this._scene = scene;
    this._graphics = scene.add.graphics();
    this._markers = scene.add.container(0, 0);
  }

  /**
   * Draw (or clear) the chain.
   * @param path         Ordered list of grid positions in the chain.
   * @param cellWorld    Converts (row, col) → world-space center.
   * @param cellSize     Current cell size in pixels.
   * @param lineOriginCell  If provided, the line starts from this cell instead of path[0].
   */
  render(
    path: Position[],
    cellWorld: CellWorldFn,
    cellSize: number,
    lineOriginCell?: Position
  ): void {
    this._graphics.clear();
    this._markers.removeAll(true);

    if (path.length === 0) return;

    const centers = path.map((p) => cellWorld(p.row, p.col));
    const lineStart = lineOriginCell
      ? cellWorld(lineOriginCell.row, lineOriginCell.col)
      : centers[0];

    // Gold connecting line
    this._graphics.lineStyle(6, 0xffdb7d, 0.95);
    this._graphics.beginPath();
    this._graphics.moveTo(lineStart.x, lineStart.y);
    for (const pt of centers) {
      this._graphics.lineTo(pt.x, pt.y);
    }
    this._graphics.strokePath();

    // Dots + numbered markers
    this._graphics.fillStyle(0xffdb7d, 1);
    const dotR = Math.max(6, cellSize * 0.07);
    const markerR = Math.max(12, cellSize * 0.13);
    const fontSize = Math.max(14, Math.floor(cellSize * 0.18));

    for (let i = 0; i < centers.length; i++) {
      const { x, y } = centers[i];

      this._graphics.fillCircle(x, y, dotR);

      const circle = this._scene.add.circle(x, y, markerR, 0x6f3f23, 0.96);
      circle.setStrokeStyle(3, 0xffdf76, 1);

      const label = this._scene.add
        .text(x, y - 1, `${i + 1}`, {
          fontFamily: "Trebuchet MS",
          fontSize: `${fontSize}px`,
          fontStyle: "bold",
          color: "#fff4de",
        })
        .setOrigin(0.5);

      this._markers.add([circle, label]);
    }
  }
}
