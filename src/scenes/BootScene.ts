import Phaser from "phaser";

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  preload(): void {
    this.load.atlas("tiles", "assets/tiles.png", "assets/tiles-atlas.json");
    this.load.atlas(
      "char-male-animated",
      "assets/char-male-animated.png",
      "assets/char-male-animated-atlas.json"
    );
    this.load.json("char-male-animated-data", "assets/char-male-animated-atlas.json");
  }

  create(): void {
    this.scene.start("GameScene");
  }
}
