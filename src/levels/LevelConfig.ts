import type { TileKind } from "@/constants";

export interface LevelConfig {
  id: number;
  key: string;
  title: string;
  intro: string;
  outro: string;
  boardCols: number;
  boardRows: number;
  burnoutCount: number;
  islandHp: number;
  allowedTiles: TileKind[];
  weights: Partial<Record<TileKind, number>>;
}

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    key: "internship",
    title: "Internship",
    intro: "Erstmal überleben. Weniger Systeme, aber kein Raum für Fehler.",
    outro: "Probezeit bestanden. Zeit für den ersten Urlaub.",
    boardCols: 6,
    boardRows: 6,
    burnoutCount: 1,
    islandHp: 18,
    allowedTiles: ["email", "coffee", "filing", "bathroom"],
    weights: {
      email: 3,
      coffee: 2,
      filing: 3,
      bathroom: 1,
    },
  },
  {
    id: 2,
    key: "junior",
    title: "Junior",
    intro: "Jetzt kommt alles auf einmal. Mehr Systeme, mehr Verantwortung.",
    outro: "Du hältst das Team zusammen. Die Beförderung ist greifbar.",
    boardCols: 8,
    boardRows: 8,
    burnoutCount: 1,
    islandHp: 26,
    allowedTiles: ["email", "meeting", "coffee", "socialising", "filing", "bathroom"],
    weights: {
      email: 3,
      meeting: 2,
      coffee: 2,
      socialising: 1,
      filing: 2,
      bathroom: 1,
    },
  },
  {
    id: 3,
    key: "senior",
    title: "Senior",
    intro: "Meetings überall. Du gewinnst nur, wenn du das Chaos strukturierst.",
    outro: "Senior überlebt. Urlaub freigeschaltet.",
    boardCols: 10,
    boardRows: 10,
    burnoutCount: 2,
    islandHp: 36,
    allowedTiles: ["email", "meeting", "coffee", "socialising", "filing", "bathroom"],
    weights: {
      email: 2,
      meeting: 4,
      coffee: 2,
      socialising: 1,
      filing: 2,
      bathroom: 1,
    },
  },
];

export function getLevelConfig(levelIndex: number): LevelConfig {
  return LEVELS[Math.max(0, Math.min(levelIndex, LEVELS.length - 1))];
}
