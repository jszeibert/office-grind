import type { BoardCell } from "@/game/BoardState";

declare const __APP_VERSION__: string;
export const GAME_VERSION: string = __APP_VERSION__;

export const SCENE_KEYS = {
  boot: "BootScene",
  start: "StartScene",
  game: "GameScene",
  ui: "UIScene",
  gameOver: "GameOverScene",
  victory: "VictoryScene",
} as const;

export const NORMAL_TILE_KINDS = [
  "email",
  "meeting",
  "coffee",
  "socialising",
  "filing",
  "bathroom",
] as const;

export type TileKind = (typeof NORMAL_TILE_KINDS)[number];

export type Orientation = "portrait" | "landscape";

export const MAX_HP = 20;
export const SCORE_FACTOR = 10;
export const WILDCARD_CHAIN_THRESHOLD = 10;

export const TILE_COLOR_FRAMES: Record<TileKind, string> = {
  email: "tile_blue_blank",
  meeting: "tile_red_blank",
  coffee: "tile_green_blank",
  socialising: "tile_purple_blank",
  filing: "tile_orange_blank",
  bathroom: "tile_pink_blank",
};

export const TILE_FILLED_FRAMES: Record<TileKind, string> = {
  email: "tile_email",
  meeting: "tile_meeting",
  coffee: "tile_coffee",
  socialising: "tile_socialising",
  filing: "tile_filing",
  bathroom: "tile_bathroom",
};

export const TILE_LABELS: Record<TileKind, string> = {
  email: "Emails",
  meeting: "Meetings",
  coffee: "Coffee",
  socialising: "Socialising",
  filing: "Filing",
  bathroom: "Bathroom",
};

export const HEALING_TILE_KINDS = new Set<TileKind>(["coffee", "socialising", "bathroom"]);

export function getCellBaseFrame(cell: BoardCell): string | null {
  if (!cell) {
    return null;
  }

  switch (cell.kind) {
    case "tile":
      return TILE_FILLED_FRAMES[cell.tileType];
    case "wildcard":
      return null;
    case "burnout":
      return TILE_COLOR_FRAMES[cell.tileType];
    case "island":
      return "tile_green_blank";
  }
}

export function getCellOverlayFrame(cell: BoardCell): string | null {
  if (!cell) {
    return null;
  }

  switch (cell.kind) {
    case "tile":
      return null;
    case "wildcard":
      return "icon_cookie";
    case "burnout":
      return "icon_burnout";
    case "island":
      return "icon_island";
  }
}

export function getViewportOrientation(width: number, height: number): Orientation {
  return width < height ? "portrait" : "landscape";
}
