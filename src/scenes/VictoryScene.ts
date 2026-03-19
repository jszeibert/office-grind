import Phaser from "phaser";
import { SCENE_KEYS } from "@/constants";
import {
  countTasks,
  createEmptyRunSummary,
  loadHighScore,
  normalizeRunSummary,
  storeHighScore,
  type RunSummary,
} from "@/game/RunSummary";
import {
  buildSummaryScene,
  startFreshRun,
  stopUiSceneIfRunning,
  type SummarySceneTheme,
} from "@/scenes/summarySceneUtils";

interface VictorySceneData {
  summary?: RunSummary;
  characterKey?: "char" | "char-female";
}

export class VictoryScene extends Phaser.Scene {
  private summary = createEmptyRunSummary();
  private characterKey: "char" | "char-female" = "char";

  private static readonly THEME: SummarySceneTheme = {
    backgroundGradient: [0x1f5e4d, 0x194534, 0x10271e, 0x091510],
    backgroundAccent: 0xa6ffd3,
    titleColor: "#effff4",
    titleStroke: "#1a6e55",
    ribbonFill: 0xffdd7a,
    ribbonStroke: 0x6a5a1c,
    ribbonText: "#4f3d00",
    cardFill: 0x1e4337,
    cardStroke: 0x4e806d,
    cardLabel: "#b8ddd0",
    cardValue: "#ffe08b",
    panelFill: 0x18372d,
    panelStroke: 0x4a7c68,
    panelTitle: "#ecfff4",
    panelAccent: "#ffe08b",
    panelText: "#dff6ea",
    buttonFill: 0x1f5c46,
    buttonStroke: 0x5fa98a,
    buttonText: "#effff4",
  };

  constructor() {
    super(SCENE_KEYS.victory);
  }

  init(data: VictorySceneData): void {
    this.summary = normalizeRunSummary(data.summary);
    this.characterKey = data.characterKey ?? this.characterKey;
  }

  create(): void {
    stopUiSceneIfRunning(this);
    const previousHighScore = loadHighScore();
    const highScore = storeHighScore(this.summary.totalScore);
    const isNewHighScore = this.summary.totalScore > previousHighScore;
    buildSummaryScene(this, {
      title: "VACATION ISLAND",
      subtitle:
        "Du hast alle Level geschafft, alle Burnouts ueberlebt und dir den Urlaub verdient.",
      cardRows: [
        { label: "DEIN SCORE", value: `${this.summary.totalScore}` },
        { label: "HIGHSCORE", value: `${highScore}` },
        { label: "LEVEL GESCHAFFT", value: `${this.summary.clearedLevels}` },
        { label: "ERLEDIGTE TASKS", value: `${countTasks(this.summary)}` },
        { label: "ZUEGE", value: `${this.summary.totalMoves}` },
        { label: "LONGEST CHAIN", value: `${this.summary.longestChain}` },
      ],
      panelTitle: "Karrierebilanz",
      buttonLabel: "Noch eine Karriere starten",
      characterKey: this.characterKey,
      characterScale: 0.33,
      summary: this.summary,
      highScore,
      isNewHighScore,
      onRestart: () => startFreshRun(this, this.characterKey),
      theme: VictoryScene.THEME,
    });
  }
}
