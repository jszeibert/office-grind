import type { TileKind } from "@/constants";

export interface LevelConfig {
  id: number;
  key: string;
  title: string;
  intro: string;
  outro: string;
  introButtonLabel: string;
  outroButtonLabel: string;
  boardCols: number;
  boardRows: number;
  burnoutCount: number;
  burnoutHp: number;
  islandHp: number;
  allowedTiles: TileKind[];
  weights: Partial<Record<TileKind, number>>;
}

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    key: "internship",
    title: "Internship",
    intro:
      "School is finally over and you just signed your first job contract. The probation period starts chaotically: emails pile up, first meetings feel important, and between paperwork you hope for coffee and exactly one quiet bathroom break.",
    outro:
      "Probation period passed. You chewed through the first stack of tasks and earned yourself a little break. Before things get serious, the first vacation island is already waiting.",
    introButtonLabel: "Start probation",
    outroButtonLabel: "Off to vacation",
    boardCols: 6,
    boardRows: 6,
    burnoutCount: 1,
    burnoutHp: 5,
    islandHp: 10,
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
    intro:
      "Welcome to the junior grind. Now it is not just more tasks but also more expectations: between meetings, chit-chat and paper piles you need to learn to hold things together without burning out yourself.",
    outro:
      "You have found your place on the team. The desk is fuller, the days longer, but you look like someone who has things under control. The next promotion is getting closer.",
    introButtonLabel: "Start the junior grind",
    outroButtonLabel: "Off to vacation",
    boardCols: 8,
    boardRows: 8,
    burnoutCount: 1,
    burnoutHp: 12,
    islandHp: 15,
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
    intro:
      "Being a senior sounds better than it feels. Meetings everywhere, responsibility everywhere, and suddenly everyone looks at you first. If you still find time for coffee, that is practically leadership material.",
    outro:
      "The senior grind did not break you. Despite burnouts, meetings and endless to-do lists you are still standing. This office does not need more heroics — it is finally time to clock out.",
    introButtonLabel: "Into the senior chaos",
    outroButtonLabel: "Clock out",
    boardCols: 10,
    boardRows: 10,
    burnoutCount: 2,
    burnoutHp: 15,
    islandHp: 20,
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
