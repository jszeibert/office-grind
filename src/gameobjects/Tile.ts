import Phaser from "phaser";
import type { TileColor, TileType } from "@/constants";
import {
  taskFrame,
  blankFrame,
  BURNOUT_ICON_FRAME,
  VACATION_ICON_FRAME,
  VACATION_BASE_COLOR,
  WILDCARD_FRAME,
} from "@/constants";

/**
 * A single board tile — renders its own layers based on tileType.
 *
 * tileType   | color required | visual
 * ---------- | -------------- | ------------------------------------------
 * "task"     | yes            | taskFrame(color) — illustrated tile
 * "burnout"  | yes            | blankFrame(color) + burnout icon on top
 * "vacation" | no (= green)   | blankFrame("green") + island icon on top
 * "cookie"   | no             | cookie icon (no background)
 *
 * Chain logic: only `color` matters — same color = can chain.
 * `tileType` controls chain rules: task starts, burnout/vacation ends.
 */
export class Tile extends Phaser.GameObjects.Container {
  readonly tileType: TileType;
  /** null only for "cookie" */
  readonly color: TileColor | null;
  /** Current hit-points. Only relevant for "burnout" and "vacation". null for others. */
  hp: number | null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    cellSize: number,
    tileType: TileType,
    color?: TileColor,
    hp?: number
  ) {
    super(scene, x, y);

    this.tileType = tileType;
    this.color = tileType === "cookie" ? null : (color ?? VACATION_BASE_COLOR);
    this.hp = hp ?? null;

    this._build(cellSize);
  }

  private _build(cellSize: number): void {
    const size = cellSize * 0.94;

    const img = (frame: string, scale = 1.0) => {
      const obj = new Phaser.GameObjects.Image(this.scene, 0, 0, "tiles", frame);
      obj.setDisplaySize(size * scale, size * scale);
      return obj;
    };

    switch (this.tileType) {
      case "task":
        this.add(img(taskFrame(this.color!)));
        break;

      case "burnout":
        this.add(img(blankFrame(this.color!)));
        this.add(img(BURNOUT_ICON_FRAME));
        break;

      case "vacation":
        this.add(img(blankFrame(VACATION_BASE_COLOR)));
        this.add(img(VACATION_ICON_FRAME));
        break;

      case "cookie":
        this.add(img(WILDCARD_FRAME, 0.65));
        break;
    }
  }
}
