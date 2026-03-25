import Phaser from "phaser";

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  preload(): void {
    this.load.atlas("tiles", "assets/tiles.png", "assets/tiles-atlas.json");
  }

  create(): void {
    this.scene.start("GameScene");
  }
}
