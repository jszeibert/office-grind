import Phaser from "phaser";
import { NORMAL_TILE_KINDS, SCENE_KEYS, TILE_FILLED_FRAMES, TILE_LABELS } from "@/constants";
import { countTasks, createEmptyRunSummary, type RunSummary } from "@/game/RunSummary";

export interface SummarySceneTheme {
  backgroundGradient: [number, number, number, number];
  backgroundAccent: number;
  titleColor: string;
  titleStroke: string;
  ribbonFill: number;
  ribbonStroke: number;
  ribbonText: string;
  cardFill: number;
  cardStroke: number;
  cardLabel: string;
  cardValue: string;
  panelFill: number;
  panelStroke: number;
  panelTitle: string;
  panelAccent: string;
  panelText: string;
  buttonFill: number;
  buttonStroke: number;
  buttonText: string;
}

export interface SummarySceneOptions {
  title: string;
  subtitle: string;
  cardRows: Array<{ label: string; value: string }>;
  panelTitle: string;
  buttonLabel: string;
  characterKey: "char" | "char-female";
  characterScale: number;
  summary: RunSummary;
  highScore: number;
  isNewHighScore: boolean;
  onRestart: () => void;
  theme: SummarySceneTheme;
}

export function stopUiSceneIfRunning(scene: Phaser.Scene): void {
  if (scene.scene.isActive(SCENE_KEYS.ui)) {
    scene.scene.stop(SCENE_KEYS.ui);
  }
}

export function startFreshRun(scene: Phaser.Scene, characterKey: "char" | "char-female"): void {
  scene.scene.start(SCENE_KEYS.game, {
    levelIndex: 0,
    characterKey,
    runSummary: createEmptyRunSummary(),
  });
}

export function buildSummaryScene(scene: Phaser.Scene, options: SummarySceneOptions): void {
  const { width, height } = scene.scale.gameSize;
  const totalTasks = countTasks(options.summary);

  const bg = scene.add.graphics();
  bg.fillGradientStyle(...options.theme.backgroundGradient, 1);
  bg.fillRect(0, 0, width, height);
  bg.fillStyle(options.theme.backgroundAccent, 0.1);
  bg.fillCircle(width * 0.18, height * 0.22, 180);
  bg.fillCircle(width * 0.82, height * 0.24, 220);
  bg.fillCircle(width * 0.52, height * 0.78, 260);

  scene.add
    .text(width / 2, 74, options.title, {
      fontFamily: "Trebuchet MS",
      fontSize: "64px",
      fontStyle: "bold",
      color: options.theme.titleColor,
      stroke: options.theme.titleStroke,
      strokeThickness: 14,
    })
    .setOrigin(0.5);

  scene.add
    .text(width / 2, 132, options.subtitle, {
      fontFamily: "Trebuchet MS",
      fontSize: "22px",
      color: options.theme.panelText,
      align: "center",
    })
    .setOrigin(0.5);

  if (options.isNewHighScore) {
    const ribbon = scene.add.graphics();
    ribbon.fillStyle(options.theme.ribbonFill, 1);
    ribbon.lineStyle(3, options.theme.ribbonStroke, 1);
    ribbon.fillRoundedRect(width / 2 - 116, 168, 232, 42, 18);
    ribbon.strokeRoundedRect(width / 2 - 116, 168, 232, 42, 18);
    scene.add
      .text(width / 2, 189, "Neuer Highscore!", {
        fontFamily: "Trebuchet MS",
        fontSize: "22px",
        fontStyle: "bold",
        color: options.theme.ribbonText,
      })
      .setOrigin(0.5);
  }

  drawStatCards(scene, options.theme, width / 2 - 388, 234, 248, options.cardRows);

  const panelX = width / 2 - 388;
  const panelY = 458;
  const panelWidth = 776;
  const panelHeight = 170;
  const panel = scene.add.graphics();
  panel.fillStyle(options.theme.panelFill, 0.94);
  panel.lineStyle(3, options.theme.panelStroke, 1);
  panel.fillRoundedRect(panelX, panelY, panelWidth, panelHeight, 26);
  panel.strokeRoundedRect(panelX, panelY, panelWidth, panelHeight, 26);

  scene.add
    .text(panelX + 24, panelY + 18, options.panelTitle, {
      fontFamily: "Trebuchet MS",
      fontSize: "24px",
      fontStyle: "bold",
      color: options.theme.panelTitle,
    })
    .setOrigin(0, 0);

  scene.add
    .text(panelX + panelWidth - 24, panelY + 20, `Insgesamt erledigt: ${totalTasks}`, {
      fontFamily: "Trebuchet MS",
      fontSize: "18px",
      fontStyle: "bold",
      color: options.theme.panelAccent,
    })
    .setOrigin(1, 0);

  NORMAL_TILE_KINDS.forEach((kind, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const rowX = panelX + 28 + column * 372;
    const rowY = panelY + 64 + row * 34;

    scene.add
      .sprite(rowX, rowY + 10, "tiles", TILE_FILLED_FRAMES[kind])
      .setDisplaySize(34, 34)
      .setOrigin(0.5);

    scene.add
      .text(rowX + 26, rowY, TILE_LABELS[kind], {
        fontFamily: "Trebuchet MS",
        fontSize: "18px",
        color: options.theme.panelText,
      })
      .setOrigin(0, 0);

    scene.add
      .text(rowX + 308, rowY, `${options.summary.taskStats[kind]}`, {
        fontFamily: "Trebuchet MS",
        fontSize: "20px",
        fontStyle: "bold",
        color: options.theme.panelAccent,
      })
      .setOrigin(1, 0);
  });

  createRestartButton(scene, options, width, height);
  scene.add
    .sprite(128, 146, options.characterKey, "front")
    .setScale(options.characterScale)
    .setAlpha(0.94);
}

function createRestartButton(
  scene: Phaser.Scene,
  options: SummarySceneOptions,
  width: number,
  height: number
): void {
  const buttonY = height - 76;
  const button = scene.add.graphics();
  button.fillStyle(options.theme.buttonFill, 0.98);
  button.lineStyle(3, options.theme.buttonStroke, 1);
  button.fillRoundedRect(width / 2 - 220, buttonY - 30, 440, 68, 22);
  button.strokeRoundedRect(width / 2 - 220, buttonY - 30, 440, 68, 22);

  const buttonLabel = scene.add
    .text(width / 2, buttonY + 4, options.buttonLabel, {
      fontFamily: "Trebuchet MS",
      fontSize: "26px",
      fontStyle: "bold",
      color: options.theme.buttonText,
    })
    .setOrigin(0.5);

  let restartPending = false;
  const restart = (): void => {
    if (restartPending) {
      return;
    }

    restartPending = true;
    options.onRestart();
  };

  const hitbox = scene.add
    .zone(width / 2, buttonY + 4, 440, 68)
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });

  hitbox.on("pointerdown", restart);
  hitbox.on("pointerup", restart);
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
  button.on("pointerdown", restart);

  buttonLabel.setInteractive({ useHandCursor: true });
  buttonLabel.on("pointerdown", restart);
  buttonLabel.on("pointerup", restart);
}

function drawStatCards(
  scene: Phaser.Scene,
  theme: SummarySceneTheme,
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
    const graphics = scene.add.graphics();

    graphics.fillStyle(theme.cardFill, 0.92);
    graphics.lineStyle(3, theme.cardStroke, 1);
    graphics.fillRoundedRect(x, y, cardWidth, cardHeight, 20);
    graphics.strokeRoundedRect(x, y, cardWidth, cardHeight, 20);

    scene.add
      .text(x + 18, y + 14, card.label, {
        fontFamily: "Trebuchet MS",
        fontSize: "16px",
        color: theme.cardLabel,
      })
      .setOrigin(0, 0);

    scene.add
      .text(x + 18, y + 40, card.value, {
        fontFamily: "Trebuchet MS",
        fontSize: "27px",
        fontStyle: "bold",
        color: theme.cardValue,
      })
      .setOrigin(0, 0);
  });
}
