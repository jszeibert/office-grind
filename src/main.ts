import Phaser from "phaser";
import { BootScene } from "@/scenes/BootScene";
import { GameScene } from "@/scenes/GameScene";
import { GameOverScene } from "@/scenes/GameOverScene";
import { StartScene } from "@/scenes/StartScene";
import { UIScene } from "@/scenes/UIScene";
import { VictoryScene } from "@/scenes/VictoryScene";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "app",
  width: 1280,
  height: 720,
  backgroundColor: "#1c120f",
  scene: [BootScene, StartScene, GameScene, UIScene, GameOverScene, VictoryScene],
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    pixelArt: false,
  },
};

new Phaser.Game(config);
