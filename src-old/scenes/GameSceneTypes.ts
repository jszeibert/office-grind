import type { Orientation } from "@/constants";
import type { RunSummary } from "@/game/RunSummary";
import type Phaser from "phaser";

export interface LayoutState {
  orientation: Orientation;
  viewportWidth: number;
  viewportHeight: number;
  boardX: number;
  boardY: number;
  cellSize: number;
  boardWidth: number;
  boardHeight: number;
}

export interface GameSceneInitData {
  levelIndex?: number;
  characterKey?: "char" | "char-female";
  runSummary?: RunSummary;
}

export interface UiStatePayload {
  levelTitle: string;
  levelNumber: number;
  hp: number;
  maxHp: number;
  score: number;
  moves: number;
  longestChain: number;
  stats: Array<{ label: string; value: number }>;
  objectiveLines: string[];
}

export interface CellView {
  container: Phaser.GameObjects.Container;
  highlight: Phaser.GameObjects.Rectangle | null;
  specialTween: Phaser.Tweens.Tween | null;
  visualSignature: string | null;
}
