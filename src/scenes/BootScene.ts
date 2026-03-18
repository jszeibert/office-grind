import Phaser from "phaser";
import { SCENE_KEYS } from "@/constants";

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.boot);
  }

  preload(): void {
    this.load.atlas("tiles", "assets/tiles.png", "assets/tiles-atlas.json");
    this.load.atlas("char", "assets/char.png", "assets/char-atlas.json");
    this.load.atlas("char-female", "assets/char-female.png", "assets/char-atlas.json");
  }

  create(): void {
    this.scene.start(SCENE_KEYS.start);
  }
}
