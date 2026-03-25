import Phaser from "phaser";
import { getCellBaseFrame, getCellOverlayFrame } from "@/constants";
import { type BoardCell, type BoardSnapshot, type CommitResult, type Position } from "@/game/BoardState";
import type { BoardState } from "@/game/BoardState";
import type { ChainManager } from "@/game/ChainManager";
import { cellToWorld, tweenAsync } from "@/game/gameUtils";
import { type CellView, type LayoutState } from "@/scenes/GameSceneTypes";

/**
 * Manages all board-related visuals: cell views, backdrop, chain line and
 * step markers, and board-settle animations.
 *
 * Designed as a plain TS class that holds a Phaser.Scene reference.
 */
export class BoardRenderer {
  readonly boardContainer: Phaser.GameObjects.Container;
  readonly boardBackdrop: Phaser.GameObjects.Graphics;
  readonly chainGraphics: Phaser.GameObjects.Graphics;
  readonly chainMarkerContainer: Phaser.GameObjects.Container;
  readonly cellViews = new Map<number, CellView>();

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.boardBackdrop = scene.add.graphics();
    this.boardContainer = scene.add.container(0, 0);
    this.chainGraphics = scene.add.graphics();
    this.chainMarkerContainer = scene.add.container(0, 0).setDepth(26);
  }

  /** Erase only the chain line (call this before animateCollection starts). */
  clearChain(): void {
    this.chainGraphics.clear();
    this.chainMarkerContainer.removeAll(true);
  }

  /** Redraw the board backdrop (checkerboard + rounded rectangle border). */
  renderBackdrop(layout: LayoutState, board: BoardState): void {
    const { boardX, boardY, boardWidth, boardHeight, cellSize } = layout;
    this.boardBackdrop.clear();
    this.boardBackdrop.fillStyle(0x4a2a24, 0.9);
    this.boardBackdrop.lineStyle(3, 0x7e5a4c, 1);
    this.boardBackdrop.fillRoundedRect(
      boardX - 10,
      boardY - 10,
      boardWidth + 20,
      boardHeight + 20,
      24
    );
    this.boardBackdrop.strokeRoundedRect(
      boardX - 10,
      boardY - 10,
      boardWidth + 20,
      boardHeight + 20,
      24
    );

    for (let row = 0; row < board.rows; row += 1) {
      for (let col = 0; col < board.cols; col += 1) {
        const x = boardX + col * cellSize;
        const y = boardY + row * cellSize;
        this.boardBackdrop.fillStyle((row + col) % 2 === 0 ? 0x2a1a17 : 0x241613, 0.8);
        this.boardBackdrop.fillRoundedRect(x + 3, y + 3, cellSize - 6, cellSize - 6, 14);
      }
    }
  }

  /**
   * Sync cell views to the current snapshot and chain path.
   * @param isAdjacentFn Used by renderChain to decide whether to draw the line from the hero.
   */
  render(
    snapshot: BoardSnapshot,
    path: Position[],
    layout: LayoutState,
    isAdjacentFn: (pos: Position) => boolean,
    forceRebuild = false
  ): void {
    if (forceRebuild) {
      for (const view of this.cellViews.values()) {
        this.destroyCellView(view);
      }
      this.boardContainer.removeAll(true);
      this.cellViews.clear();
    }

    this.chainGraphics.clear();
    this.chainMarkerContainer.removeAll(true);

    const pathKey = new Set(path.map((p) => `${p.row}:${p.col}`));
    const activeUids = new Set<number>();

    for (let row = 0; row < snapshot.rows; row += 1) {
      for (let col = 0; col < snapshot.cols; col += 1) {
        const cell = snapshot.grid[row][col];
        if (!cell) continue;

        activeUids.add(cell.uid);
        const position = { row, col };
        const highlighted = pathKey.has(`${row}:${col}`);
        const existingView = this.cellViews.get(cell.uid);

        if (existingView) {
          this.syncCellView(existingView, cell, position, highlighted, layout);
          continue;
        }

        const nextView = this.createCellView(cell, position, highlighted, layout);
        this.boardContainer.add(nextView.container);
        this.cellViews.set(cell.uid, nextView);
      }
    }

    for (const [uid, view] of this.cellViews) {
      if (!activeUids.has(uid)) {
        this.destroyCellView(view);
        this.cellViews.delete(uid);
      }
    }

    this.renderChain(path, snapshot.hero, layout, isAdjacentFn);
  }

  /** Animate cells settling after a chain commit (movements + spawns). */
  async animateBoardSettle(
    nextSnapshot: BoardSnapshot,
    result: CommitResult,
    layout: LayoutState
  ): Promise<void> {
    const animations: Array<Promise<void>> = [];

    for (const movement of result.movements.sort((a, b) => a.to.row - b.to.row)) {
      const view = this.cellViews.get(movement.uid);
      if (!view) continue;

      const point = cellToWorld(movement.to, layout);
      animations.push(
        tweenAsync(this.scene, {
          targets: view.container,
          x: point.x,
          y: point.y,
          duration: 130 + Math.abs(movement.to.row - movement.from.row) * 55,
          ease: "Bounce.Out",
        })
      );
    }

    for (const spawn of result.spawns) {
      const cell = nextSnapshot.grid[spawn.to.row]?.[spawn.to.col];
      if (!cell) continue;

      const point = cellToWorld(spawn.to, layout);
      const view = this.createCellView(cell, spawn.to, false, layout);
      this.boardContainer.add(view.container);
      this.cellViews.set(cell.uid, view);

      if (cell.kind === "tile") {
        view.container.y = layout.boardY - layout.cellSize * 0.8;
        animations.push(
          tweenAsync(this.scene, {
            targets: view.container,
            y: point.y,
            duration: 210 + spawn.to.row * 22,
            ease: "Bounce.Out",
          })
        );
      } else {
        view.container.setAlpha(0).setScale(0.2);
        animations.push(
          tweenAsync(this.scene, {
            targets: view.container,
            alpha: 1,
            scaleX: 1,
            scaleY: 1,
            duration: 180,
            ease: "Back.Out",
          })
        );
      }
    }

    await Promise.all(animations);
  }

  createCellView(
    cell: NonNullable<BoardCell>,
    position: Position,
    highlighted: boolean,
    layout: LayoutState
  ): CellView {
    const view: CellView = {
      container: this.scene.add.container(0, 0),
      highlight: null,
      specialTween: null,
      visualSignature: null,
    };

    this.syncCellView(view, cell, position, highlighted, layout);
    return view;
  }

  syncCellView(
    view: CellView,
    cell: NonNullable<BoardCell>,
    position: Position,
    highlighted: boolean,
    layout: LayoutState
  ): void {
    const center = cellToWorld(position, layout);
    view.container.setPosition(center.x, center.y);
    const visualSignature = this.buildCellViewSignature(cell, layout);

    if (view.visualSignature !== visualSignature) {
      this.rebuildCellView(view, cell, layout);
      view.visualSignature = visualSignature;
    }

    this.updateCellHighlight(view, highlighted, layout);
  }

  rebuildCellView(view: CellView, cell: NonNullable<BoardCell>, layout: LayoutState): void {
    if (view.specialTween) {
      view.specialTween.stop();
      view.specialTween = null;
    }

    view.container.removeAll(true);
    view.highlight = null;

    const baseFrame = getCellBaseFrame(cell);
    if (baseFrame) {
      const sprite = this.scene.add.sprite(0, 0, "tiles", baseFrame);
      sprite.setDisplaySize(layout.cellSize * 0.94, layout.cellSize * 0.94);
      view.container.add(sprite);
    }

    if (cell.kind === "burnout" || cell.kind === "island") {
      const specialFrameBack = this.scene.add.rectangle(
        0,
        0,
        layout.cellSize * 0.9,
        layout.cellSize * 0.9,
        cell.kind === "burnout" ? 0xff8f5a : 0x6fe2d0,
        0.12
      );
      specialFrameBack.setStrokeStyle(3, cell.kind === "burnout" ? 0xff9d54 : 0x7ff2e0, 0.95);
      view.container.add(specialFrameBack);

      view.specialTween = this.scene.tweens.add({
        targets: specialFrameBack,
        alpha: 0.28,
        scaleX: 1.06,
        scaleY: 1.06,
        duration: cell.kind === "burnout" ? 580 : 820,
        yoyo: true,
        repeat: -1,
        ease: "Sine.InOut",
      });
    }

    const overlayFrame = getCellOverlayFrame(cell);
    if (overlayFrame) {
      const overlay = this.scene.add.sprite(0, 0, "tiles", overlayFrame);
      const overlayScale =
        cell.kind === "wildcard"
          ? 0.62
          : cell.kind === "burnout" || cell.kind === "island"
            ? 0.94
            : 0.34;
      if (cell.kind === "burnout" || cell.kind === "island") {
        overlay.setPosition(0, -layout.cellSize * 0.02);
      }
      overlay.setDisplaySize(layout.cellSize * overlayScale, layout.cellSize * overlayScale);
      view.container.add(overlay);
    }

    if (cell.kind === "burnout" || cell.kind === "island") {
      const hpText = this.scene.add
        .text(0, layout.cellSize * 0.31, `${cell.hp}`, {
          fontFamily: "Trebuchet MS",
          fontSize: `${Math.max(12, Math.floor(layout.cellSize * 0.16))}px`,
          color: "#fff7df",
          stroke: "#3b231a",
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      view.container.add(hpText);
    }
  }

  updateCellHighlight(view: CellView, highlighted: boolean, layout: LayoutState): void {
    if (highlighted && !view.highlight) {
      view.highlight = this.scene.add.rectangle(
        0,
        0,
        layout.cellSize * 0.96,
        layout.cellSize * 0.96
      );
      view.highlight.setStrokeStyle(4, 0xffdf76, 1);
      view.container.add(view.highlight);
      return;
    }

    if (!highlighted && view.highlight) {
      view.highlight.destroy();
      view.highlight = null;
    }
  }

  buildCellViewSignature(cell: NonNullable<BoardCell>, layout: LayoutState): string {
    switch (cell.kind) {
      case "tile":
        return `tile:${cell.tileType}:${layout.cellSize}`;
      case "wildcard":
        return `wildcard:${layout.cellSize}`;
      case "burnout":
        return `burnout:${cell.tileType}:${cell.hp}:${cell.maxHp}:${layout.cellSize}`;
      case "island":
        return `island:${cell.hp}:${cell.maxHp}:${layout.cellSize}`;
    }
  }

  destroyCellView(view: CellView): void {
    if (view.specialTween) {
      view.specialTween.stop();
    }
    view.container.destroy();
  }

  private renderChain(
    path: Position[],
    heroPos: Position,
    layout: LayoutState,
    isAdjacentFn: (pos: Position) => boolean
  ): void {
    if (path.length === 0) return;

    this.chainGraphics.lineStyle(6, 0xffdb7d, 0.95);
    this.chainGraphics.fillStyle(0xffdb7d, 1);

    // When the first tile is adjacent to the hero, draw the line starting from the hero
    const startsFromHero = isAdjacentFn(path[0]);
    const lineOrigin = startsFromHero
      ? cellToWorld(heroPos, layout)
      : cellToWorld(path[0], layout);

    this.chainGraphics.beginPath();
    this.chainGraphics.moveTo(lineOrigin.x, lineOrigin.y);

    for (const position of path) {
      const point = cellToWorld(position, layout);
      this.chainGraphics.lineTo(point.x, point.y);
    }
    this.chainGraphics.strokePath();

    for (const position of path) {
      const point = cellToWorld(position, layout);
      this.chainGraphics.fillCircle(point.x, point.y, Math.max(6, layout.cellSize * 0.07));
    }

    path.forEach((position, index) => {
      const point = cellToWorld(position, layout);
      const marker = this.scene.add.circle(
        point.x,
        point.y,
        Math.max(12, layout.cellSize * 0.13),
        0x6f3f23,
        0.96
      );
      marker.setStrokeStyle(3, 0xffdf76, 1);
      const text = this.scene.add
        .text(point.x, point.y - 1, `${index + 1}`, {
          fontFamily: "Trebuchet MS",
          fontSize: `${Math.max(14, Math.floor(layout.cellSize * 0.18))}px`,
          fontStyle: "bold",
          color: "#fff4de",
        })
        .setOrigin(0.5);
      this.chainMarkerContainer.add([marker, text]);
    });
  }
}
