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
import { LEVELS } from "@/levels/LevelConfig";

interface GameOverSceneData {
  summary?: RunSummary;
  characterKey?: "char" | "char-female";
}

export class GameOverScene extends Phaser.Scene {
  private summary = createEmptyRunSummary();
  private characterKey: "char" | "char-female" = "char";

  constructor() {
    super(SCENE_KEYS.gameOver);
  }

  init(data: GameOverSceneData): void {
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
    const reachedLevel =
      LEVELS[Math.max(0, Math.min(this.summary.reachedLevel - 1, LEVELS.length - 1))];
    const totalTasks = countTasks(this.summary);

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x561f18, 0x34110d, 0x1a0b09, 0x100606, 1);
    bg.fillRect(0, 0, width, height);
    bg.fillStyle(0xe06b4b, 0.1);
    bg.fillCircle(width * 0.18, height * 0.22, 180);
    bg.fillCircle(width * 0.82, height * 0.24, 220);
    bg.fillCircle(width * 0.52, height * 0.78, 260);

    this.add
      .text(width / 2, 74, "BURNOUT", {
        fontFamily: "Trebuchet MS",
        fontSize: "64px",
        fontStyle: "bold",
        color: "#fff1df",
        stroke: "#8c2f21",
        strokeThickness: 14,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 132, "Der Job hat dich erwischt. Zeit fuer eine neue Bewerbung.", {
        fontFamily: "Trebuchet MS",
        fontSize: "22px",
        color: "#ffd8c0",
        align: "center",
      })
      .setOrigin(0.5);

    if (isNewHighScore) {
      const ribbon = this.add.graphics();
      ribbon.fillStyle(0xffc95e, 1);
      ribbon.lineStyle(3, 0x8a5b19, 1);
      ribbon.fillRoundedRect(width / 2 - 116, 168, 232, 42, 18);
      ribbon.strokeRoundedRect(width / 2 - 116, 168, 232, 42, 18);
      this.add
        .text(width / 2, 189, "Neuer Highscore!", {
          fontFamily: "Trebuchet MS",
          fontSize: "22px",
          fontStyle: "bold",
          color: "#5a2f00",
        })
        .setOrigin(0.5);
    }

    this.drawStatCards(width / 2 - 388, 234, 248, [
      { label: "DEIN SCORE", value: `${this.summary.totalScore}` },
      { label: "HIGHSCORE", value: `${highScore}` },
      {
        label: "LEVEL ERREICHT",
        value: reachedLevel
          ? `${this.summary.reachedLevel} · ${reachedLevel.title}`
          : "1 · Internship",
      },
      { label: "LEVEL GESCHAFFT", value: `${this.summary.clearedLevels}` },
      { label: "ZUEGE", value: `${this.summary.totalMoves}` },
      { label: "LONGEST CHAIN", value: `${this.summary.longestChain}` },
    ]);

    const panelX = width / 2 - 388;
    const panelY = 458;
    const panelWidth = 776;
    const panelHeight = 170;
    const panel = this.add.graphics();
    panel.fillStyle(0x3a241f, 0.94);
    panel.lineStyle(3, 0x735349, 1);
    panel.fillRoundedRect(panelX, panelY, panelWidth, panelHeight, 26);
    panel.strokeRoundedRect(panelX, panelY, panelWidth, panelHeight, 26);

    this.add
      .text(panelX + 24, panelY + 18, "Aufgaben ueber alle Level", {
        fontFamily: "Trebuchet MS",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#fff0de",
      })
      .setOrigin(0, 0);

    this.add
      .text(panelX + panelWidth - 24, panelY + 20, `Insgesamt erledigt: ${totalTasks}`, {
        fontFamily: "Trebuchet MS",
        fontSize: "18px",
        fontStyle: "bold",
        color: "#ffc95e",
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
          color: "#f7dfc9",
        })
        .setOrigin(0, 0);

      this.add
        .text(rowX + 308, rowY, `${this.summary.taskStats[kind]}`, {
          fontFamily: "Trebuchet MS",
          fontSize: "20px",
          fontStyle: "bold",
          color: "#ffcf67",
        })
        .setOrigin(1, 0);
    });

    const buttonY = height - 76;
    const button = this.add.graphics();
    button.fillStyle(0x5a2e22, 0.98);
    button.lineStyle(3, 0x9a6d56, 1);
    button.fillRoundedRect(width / 2 - 220, buttonY - 30, 440, 68, 22);
    button.strokeRoundedRect(width / 2 - 220, buttonY - 30, 440, 68, 22);

    const buttonLabel = this.add
      .text(width / 2, buttonY + 4, "Bewerbung auf einen neuen Job", {
        fontFamily: "Trebuchet MS",
        fontSize: "26px",
        fontStyle: "bold",
        color: "#fff4de",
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

    this.add.sprite(128, 146, this.characterKey, "front").setScale(0.35).setAlpha(0.92);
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

      graphics.fillStyle(0x4c2c24, 0.92);
      graphics.lineStyle(3, 0x76584a, 1);
      graphics.fillRoundedRect(x, y, cardWidth, cardHeight, 20);
      graphics.strokeRoundedRect(x, y, cardWidth, cardHeight, 20);

      this.add
        .text(x + 18, y + 14, card.label, {
          fontFamily: "Trebuchet MS",
          fontSize: "16px",
          color: "#d7b9a8",
        })
        .setOrigin(0, 0);

      this.add
        .text(x + 18, y + 40, card.value, {
          fontFamily: "Trebuchet MS",
          fontSize: "27px",
          fontStyle: "bold",
          color: "#ffcf67",
        })
        .setOrigin(0, 0);
    });
  }
}
