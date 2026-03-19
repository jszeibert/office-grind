import Phaser from "phaser";
import { SCENE_KEYS } from "@/constants";
import {
  createEmptyRunSummary,
  loadHighScore,
  normalizeRunSummary,
  storeHighScore,
  type RunSummary,
} from "@/game/RunSummary";
import { LEVELS } from "@/levels/LevelConfig";
import {
  buildSummaryScene,
  startFreshRun,
  stopUiSceneIfRunning,
  type SummarySceneTheme,
} from "@/scenes/summarySceneUtils";

interface GameOverSceneData {
  summary?: RunSummary;
  characterKey?: "char" | "char-female";
}

export class GameOverScene extends Phaser.Scene {
  private summary = createEmptyRunSummary();
  private characterKey: "char" | "char-female" = "char";

  private static readonly THEME: SummarySceneTheme = {
    backgroundGradient: [0x561f18, 0x34110d, 0x1a0b09, 0x100606],
    backgroundAccent: 0xe06b4b,
    titleColor: "#fff1df",
    titleStroke: "#8c2f21",
    ribbonFill: 0xffc95e,
    ribbonStroke: 0x8a5b19,
    ribbonText: "#5a2f00",
    cardFill: 0x4c2c24,
    cardStroke: 0x76584a,
    cardLabel: "#d7b9a8",
    cardValue: "#ffcf67",
    panelFill: 0x3a241f,
    panelStroke: 0x735349,
    panelTitle: "#fff0de",
    panelAccent: "#ffc95e",
    panelText: "#f7dfc9",
    buttonFill: 0x5a2e22,
    buttonStroke: 0x9a6d56,
    buttonText: "#fff4de",
  };

  constructor() {
    super(SCENE_KEYS.gameOver);
  }

  init(data: GameOverSceneData): void {
    this.summary = normalizeRunSummary(data.summary);
    this.characterKey = data.characterKey ?? this.characterKey;
  }

  create(): void {
    stopUiSceneIfRunning(this);
    const previousHighScore = loadHighScore();
    const highScore = storeHighScore(this.summary.totalScore);
    const isNewHighScore = this.summary.totalScore > previousHighScore;
    const reachedLevel =
      LEVELS[Math.max(0, Math.min(this.summary.reachedLevel - 1, LEVELS.length - 1))];
    buildSummaryScene(this, {
      title: "BURNOUT",
      subtitle: "Der Job hat dich erwischt. Zeit fuer eine neue Bewerbung.",
      cardRows: [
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
      ],
      panelTitle: "Aufgaben ueber alle Level",
      buttonLabel: "Bewerbung auf einen neuen Job",
      characterKey: this.characterKey,
      characterScale: 0.35,
      summary: this.summary,
      highScore,
      isNewHighScore,
      onRestart: () => startFreshRun(this, this.characterKey),
      theme: GameOverScene.THEME,
    });
  }
}
