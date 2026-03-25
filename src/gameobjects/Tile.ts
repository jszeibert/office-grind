import Phaser from "phaser";

const TILE_FRAMES = [
  "tile_email",
  "tile_meeting",
  "tile_coffee",
  "tile_socialising",
  "tile_filing",
  "tile_bathroom",
] as const;

export type TileFrame = (typeof TILE_FRAMES)[number];

/**
 * A single board tile — a sprite from the "tiles" atlas.
 * Sized to fit inside one grid cell (94 % of cellSize).
 * Position is relative to the parent Grid container.
 */
export class Tile extends Phaser.GameObjects.Image {
  readonly frame_key: TileFrame;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    cellSize: number,
    frame: TileFrame,
  ) {
    super(scene, x, y, "tiles", frame);
    this.frame_key = frame;
    const size = cellSize * 0.94;
    this.setDisplaySize(size, size);
  }

  /** Pick a random tile frame from the available set. */
  static randomFrame(): TileFrame {
    return TILE_FRAMES[Math.floor(Math.random() * TILE_FRAMES.length)];
  }
}
