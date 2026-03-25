/**
 * True when running under the Vite dev server.
 * Automatically false in production builds.
 */
export const DEBUG: boolean = import.meta.env.DEV;

/**
 * Fraction of cellSize that counts as a pointer hit (centered on the cell).
 * < 1.0 creates dead zones at tile corners, making diagonal dragging easier.
 */
export const HITBOX_RATIO = 0.56;

/**
 * TileColor is the primary axis of game logic:
 * only tiles with the same color can be connected in a chain.
 *
 * Each color maps to one task name, which is embedded in the atlas
 * frame name — so no lookup tables are needed for rendering.
 *
 * Frame naming convention (always followed by the atlas):
 *   task tile  → tile_<color>_<taskName>   e.g. tile_blue_email
 *   blank base → tile_<color>_blank         e.g. tile_blue_blank
 *   cookie     → icon_cookie
 *   burnout    → icon_burnout  (overlaid on blank base)
 *   vacation   → icon_island   (overlaid on tile_green_blank)
 */

/** The six playable colors. Color = chain identity. */
export const TILE_COLORS = {
  blue: { task: "email" },
  red: { task: "meeting" },
  green: { task: "coffee" },
  purple: { task: "socialising" },
  orange: { task: "filing" },
  pink: { task: "bathroom" },
} as const;

export type TileColor = keyof typeof TILE_COLORS;
export const ALL_COLORS = Object.keys(TILE_COLORS) as TileColor[];

/** Behavioral role — drives chain rules, not rendering. */
export type TileType = "task" | "burnout" | "vacation" | "cookie";

// ---------------------------------------------------------------------------
// Frame helpers — derive atlas names from color, no maps needed
// ---------------------------------------------------------------------------

/** Full illustrated tile (used by task tiles). */
export const taskFrame = (c: TileColor): string => `tile_${c}_${TILE_COLORS[c].task}`;

/** Blank colour background (used by burnout base layer). */
export const blankFrame = (c: TileColor): string => `tile_${c}_blank`;

// Special tiles — no color component
export const BURNOUT_ICON_FRAME = "icon_burnout";
export const VACATION_ICON_FRAME = "icon_island";
export const VACATION_BASE_COLOR: TileColor = "green"; // vacation is always green
export const WILDCARD_FRAME = "icon_cookie";

/** Returns true for tile types that act as chain terminators (burnout / vacation). */
export function isTerminalType(type: TileType): boolean {
  return type === "burnout" || type === "vacation";
}
