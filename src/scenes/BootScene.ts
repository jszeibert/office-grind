import Phaser from "phaser";
import { SCENE_KEYS } from "@/constants";

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.boot);
  }

  preload(): void {
    this.load.atlas("tiles", "assets/tiles.png", "assets/tiles-atlas.json");
    this.load.atlas(
      "char-male-animated",
      "assets/char-male-animated.png",
      "assets/char-male-animated-atlas.json"
    );
    this.load.atlas(
      "char-female-animated",
      "assets/char-female-animated.png",
      "assets/char-female-animated-atlas.json"
    );
    this.load.json("char-male-animated-data", "assets/char-male-animated-atlas.json");
    this.load.json("char-female-animated-data", "assets/char-female-animated-atlas.json");
  }

  create(): void {
    this.scene.start(SCENE_KEYS.start);
  }
}
