import Phaser from "phaser";
import { NORMAL_TILE_KINDS, SCENE_KEYS, TILE_FILLED_FRAMES, TILE_LABELS } from "@/constants";
import {
  countTasks,
  createEmptyRunSummary,
  loadHighScore,
  normalizeRunSummary,
  storeHighScore,
  type RunSummary,
} from "@/game/RunSummary";

interface VictorySceneData {
  summary?: RunSummary;
  characterKey?: "char" | "char-female";
}

export class VictoryScene extends Phaser.Scene {
  private summary = createEmptyRunSummary();
  private characterKey: "char" | "char-female" = "char";

  constructor() {
    super(SCENE_KEYS.victory);
  }

  init(data: VictorySceneData): void {
    this.summary = normalizeRunSummary(data.summary);
    this.characterKey = data.characterKey ?? this.characterKey;
  }

  create(): void {
    if (this.scene.isActive(SCENE_KEYS.ui)) {
      this.scene.stop(SCENE_KEYS.ui);
    }

    const { width, height } = this.scale.gameSize;
    const previousHighScore = loadHighScore();
    const highScore = storeHighScore(this.summary.totalScore);
    const isNewHighScore = this.summary.totalScore > previousHighScore;
    const totalTasks = countTasks(this.summary);

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1f5e4d, 0x194534, 0x10271e, 0x091510, 1);
    bg.fillRect(0, 0, width, height);
    bg.fillStyle(0xa6ffd3, 0.08);
    bg.fillCircle(width * 0.18, height * 0.2, 180);
    bg.fillCircle(width * 0.82, height * 0.24, 220);
    bg.fillCircle(width * 0.52, height * 0.8, 260);

    this.add
      .text(width / 2, 70, "VACATION ISLAND", {
        fontFamily: "Trebuchet MS",
        fontSize: "60px",
        fontStyle: "bold",
        color: "#effff4",
        stroke: "#1a6e55",
        strokeThickness: 14,
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        126,
        "Du hast alle Level geschafft, alle Burnouts ueberlebt und dir den Urlaub verdient.",
        {
          fontFamily: "Trebuchet MS",
          fontSize: "22px",
          color: "#d5ffea",
          align: "center",
        }
      )
      .setOrigin(0.5);

    if (isNewHighScore) {
      const ribbon = this.add.graphics();
      ribbon.fillStyle(0xffdd7a, 1);
      ribbon.lineStyle(3, 0x6a5a1c, 1);
      ribbon.fillRoundedRect(width / 2 - 116, 162, 232, 42, 18);
      ribbon.strokeRoundedRect(width / 2 - 116, 162, 232, 42, 18);
      this.add
        .text(width / 2, 183, "Neuer Highscore!", {
          fontFamily: "Trebuchet MS",
          fontSize: "22px",
          fontStyle: "bold",
          color: "#4f3d00",
        })
        .setOrigin(0.5);
    }

    this.drawStatCards(width / 2 - 388, 224, 248, [
      { label: "DEIN SCORE", value: `${this.summary.totalScore}` },
      { label: "HIGHSCORE", value: `${highScore}` },
      { label: "LEVEL GESCHAFFT", value: `${this.summary.clearedLevels}` },
      { label: "ERLEDIGTE TASKS", value: `${totalTasks}` },
      { label: "ZUEGE", value: `${this.summary.totalMoves}` },
      { label: "LONGEST CHAIN", value: `${this.summary.longestChain}` },
    ]);

    const panelX = width / 2 - 388;
    const panelY = 448;
    const panelWidth = 776;
    const panelHeight = 170;
    const panel = this.add.graphics();
    panel.fillStyle(0x18372d, 0.94);
    panel.lineStyle(3, 0x4a7c68, 1);
    panel.fillRoundedRect(panelX, panelY, panelWidth, panelHeight, 26);
    panel.strokeRoundedRect(panelX, panelY, panelWidth, panelHeight, 26);

    this.add
      .text(panelX + 24, panelY + 18, "Karrierebilanz", {
        fontFamily: "Trebuchet MS",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#ecfff4",
      })
      .setOrigin(0, 0);

    this.add
      .text(panelX + panelWidth - 24, panelY + 20, `Insgesamt erledigt: ${totalTasks}`, {
        fontFamily: "Trebuchet MS",
        fontSize: "18px",
        fontStyle: "bold",
        color: "#ffe08b",
      })
      .setOrigin(1, 0);

    NORMAL_TILE_KINDS.forEach((kind, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const rowX = panelX + 28 + column * 372;
      const rowY = panelY + 64 + row * 34;

      this.add
        .sprite(rowX, rowY + 10, "tiles", TILE_FILLED_FRAMES[kind])
        .setDisplaySize(34, 34)
        .setOrigin(0.5);

      this.add
        .text(rowX + 26, rowY, TILE_LABELS[kind], {
          fontFamily: "Trebuchet MS",
          fontSize: "18px",
          color: "#dff6ea",
        })
        .setOrigin(0, 0);

      this.add
        .text(rowX + 308, rowY, `${this.summary.taskStats[kind]}`, {
          fontFamily: "Trebuchet MS",
          fontSize: "20px",
          fontStyle: "bold",
          color: "#ffe08b",
        })
        .setOrigin(1, 0);
    });

    const buttonY = height - 76;
    const button = this.add.graphics();
    button.fillStyle(0x1f5c46, 0.98);
    button.lineStyle(3, 0x5fa98a, 1);
    button.fillRoundedRect(width / 2 - 220, buttonY - 30, 440, 68, 22);
    button.strokeRoundedRect(width / 2 - 220, buttonY - 30, 440, 68, 22);

    const buttonLabel = this.add
      .text(width / 2, buttonY + 4, "Noch eine Karriere starten", {
        fontFamily: "Trebuchet MS",
        fontSize: "26px",
        fontStyle: "bold",
        color: "#effff4",
      })
      .setOrigin(0.5);

    let restartPending = false;
    const restartRun = (): void => {
      if (restartPending) {
        return;
      }

      restartPending = true;
      this.scene.start(SCENE_KEYS.game, {
        levelIndex: 0,
        characterKey: this.characterKey,
        runSummary: createEmptyRunSummary(),
      });
    };

    const hitbox = this.add
      .zone(width / 2, buttonY + 4, 440, 68)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    hitbox.on("pointerdown", restartRun);
    hitbox.on("pointerup", restartRun);
    hitbox.on("pointerover", () => {
      buttonLabel.setScale(1.03);
    });
    hitbox.on("pointerout", () => {
      buttonLabel.setScale(1);
    });

    button.setInteractive(
      new Phaser.Geom.Rectangle(width / 2 - 220, buttonY - 30, 440, 68),
      Phaser.Geom.Rectangle.Contains
    );
    button.on("pointerdown", restartRun);

    buttonLabel.setInteractive({ useHandCursor: true });
    buttonLabel.on("pointerdown", restartRun);
    buttonLabel.on("pointerup", restartRun);

    this.add.sprite(128, 144, this.characterKey, "front").setScale(0.33).setAlpha(0.95);
  }

  private drawStatCards(
    startX: number,
    startY: number,
    cardWidth: number,
    cards: Array<{ label: string; value: string }>
  ): void {
    const gap = 16;
    const cardHeight = 86;

    cards.forEach((card, index) => {
      const column = index % 3;
      const row = Math.floor(index / 3);
      const x = startX + column * (cardWidth + gap);
      const y = startY + row * (cardHeight + 14);
      const graphics = this.add.graphics();

      graphics.fillStyle(0x1e4337, 0.92);
      graphics.lineStyle(3, 0x4e806d, 1);
      graphics.fillRoundedRect(x, y, cardWidth, cardHeight, 20);
      graphics.strokeRoundedRect(x, y, cardWidth, cardHeight, 20);

      this.add
        .text(x + 18, y + 14, card.label, {
          fontFamily: "Trebuchet MS",
          fontSize: "16px",
          color: "#b8ddd0",
        })
        .setOrigin(0, 0);

      this.add
        .text(x + 18, y + 40, card.value, {
          fontFamily: "Trebuchet MS",
          fontSize: "27px",
          fontStyle: "bold",
          color: "#ffe08b",
        })
        .setOrigin(0, 0);
    });
  }
}
