import Phaser from "phaser";
import {
  getCellBaseFrame,
  getCellOverlayFrame,
  getViewportOrientation,
  HEALING_TILE_KINDS,
  MAX_HP,
  SCENE_KEYS,
  SCORE_FACTOR,
  TILE_LABELS,
  type Orientation,
  type TileKind,
} from "@/constants";
import {
  BoardState,
  type BoardCell,
  type BoardSnapshot,
  type CommitResult,
  type Position,
} from "@/game/BoardState";
import { ChainManager } from "@/game/ChainManager";
import {
  createEmptyRunSummary,
  finalizeRunSummary,
  normalizeRunSummary,
  type RunSummary,
} from "@/game/RunSummary";
import { LEVELS, getLevelConfig } from "@/levels/LevelConfig";

const DEBUG_MODE = Boolean((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV);
const HERO_SCALE_MULTIPLIER = 0.92;
const HERO_Y_OFFSET_RATIO = 0.16;
const CELL_SELECTION_INSET_RATIO = 0.18;

interface LayoutState {
  orientation: Orientation;
  viewportWidth: number;
  viewportHeight: number;
  boardX: number;
  boardY: number;
  cellSize: number;
  boardWidth: number;
  boardHeight: number;
}

interface GameSceneInitData {
  levelIndex?: number;
  characterKey?: "char" | "char-female";
  runSummary?: RunSummary;
}

interface UiStatePayload {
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

interface CellView {
  container: Phaser.GameObjects.Container;
  highlight: Phaser.GameObjects.Rectangle | null;
  specialTween: Phaser.Tweens.Tween | null;
  visualSignature: string | null;
}

export class GameScene extends Phaser.Scene {
  private levelIndex = 0;
  private characterKey: "char" | "char-female" = "char";

  private get animatedCharKey(): string {
    return this.characterKey === "char-female" ? "char-female-animated" : "char-male-animated";
  }
  private runSummary: RunSummary = createEmptyRunSummary();
  private board!: BoardState;
  private chain!: ChainManager;
  private layout!: LayoutState;
  private boardContainer!: Phaser.GameObjects.Container;
  private boardBackdrop!: Phaser.GameObjects.Graphics;
  private chainGraphics!: Phaser.GameObjects.Graphics;
  private chainMarkerContainer!: Phaser.GameObjects.Container;
  private heroSprite!: Phaser.GameObjects.Sprite;
  private messageText!: Phaser.GameObjects.Text;
  private overlayContainer!: Phaser.GameObjects.Container;
  private overlayGraphics!: Phaser.GameObjects.Graphics;
  private overlayTitleText!: Phaser.GameObjects.Text;
  private overlayBodyText!: Phaser.GameObjects.Text;
  private overlayButtonGraphics!: Phaser.GameObjects.Graphics;
  private overlayButtonLabel!: Phaser.GameObjects.Text;
  private overlayButtonZone!: Phaser.GameObjects.Zone;
  private skipButtonContainer!: Phaser.GameObjects.Container;
  private skipButtonGraphics!: Phaser.GameObjects.Graphics;
  private skipButtonLabel!: Phaser.GameObjects.Text;
  private skipButtonZone!: Phaser.GameObjects.Zone;
  private snapshot!: BoardSnapshot;
  private cellViews = new Map<number, CellView>();
  private overlayActive = false;
  private overlayAction: (() => void) | null = null;
  private resolving = false;
  private idleWaveTimer: Phaser.Time.TimerEvent | null = null;
  private readonly IDLE_WAVE_DELAY_MS = 30_000;

  constructor() {
    super(SCENE_KEYS.game);
  }

  init(data: GameSceneInitData): void {
    this.levelIndex = data.levelIndex ?? 0;
    this.characterKey = data.characterKey ?? this.characterKey;
    this.runSummary = normalizeRunSummary(data.runSummary);
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#1c120f");

    this.board = new BoardState(getLevelConfig(this.levelIndex));
    this.chain = new ChainManager(this.board);
    this.snapshot = this.board.createSnapshot();

    this.boardBackdrop = this.add.graphics();
    this.boardContainer = this.add.container(0, 0);
    this.chainGraphics = this.add.graphics();
    this.chainMarkerContainer = this.add.container(0, 0).setDepth(26);
    this.heroSprite = this.add.sprite(0, 0, this.animatedCharKey, "idle");
    this.heroSprite.setOrigin(0.5, 0.82).setDepth(20);
    this.ensureCharAnimations();
    this.heroSprite.play(`${this.animatedCharKey}_idle`);
    this.messageText = this.add
      .text(0, 0, "", {
        fontFamily: "Trebuchet MS",
        fontSize: "24px",
        color: "#fff2d7",
        stroke: "#47271f",
        strokeThickness: 6,
      })
      .setOrigin(0.5, 0)
      .setDepth(30)
      .setVisible(false);

    this.createOverlayUi();
    this.createDebugUi();

    this.input.on("pointerdown", this.handlePointerDown, this);
    this.input.on("pointermove", this.handlePointerMove, this);
    this.input.on("pointerup", this.handlePointerUp, this);
    this.input.on("pointerdown", this.resetIdleWaveTimer, this);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    if (!this.scene.isActive(SCENE_KEYS.ui)) {
      this.scene.launch(SCENE_KEYS.ui);
    }

    this.scene.bringToTop(SCENE_KEYS.ui);

    this.handleResize();
    this.refreshBoard(true);
    this.syncUi();
    this.showIntroOverlay();
    this.resetIdleWaveTimer();
  }

  private handleResize(): void {
    const viewportWidth = this.scale.gameSize.width;
    const viewportHeight = this.scale.gameSize.height;
    const orientation = getViewportOrientation(viewportWidth, viewportHeight);
    const outerPadding = 24;
    const topPadding = orientation === "portrait" ? 278 : 210;
    const sidePanelWidth = orientation === "landscape" ? 168 : 0;
    const bottomPanelHeight = orientation === "portrait" ? 232 : 68;
    const availableWidth = viewportWidth - outerPadding * 2 - sidePanelWidth;
    const availableHeight = viewportHeight - topPadding - outerPadding - bottomPanelHeight;
    const cellSize = Math.floor(
      Math.min(availableWidth / this.board.cols, availableHeight / this.board.rows)
    );
    const boardWidth = cellSize * this.board.cols;
    const boardHeight = cellSize * this.board.rows;
    const boardX =
      orientation === "landscape" ? outerPadding : Math.floor((viewportWidth - boardWidth) / 2);
    const boardY = topPadding;

    this.layout = {
      orientation,
      viewportWidth,
      viewportHeight,
      boardX,
      boardY,
      cellSize,
      boardWidth,
      boardHeight,
    };

    this.messageText.setPosition(viewportWidth / 2, orientation === "portrait" ? 206 : 146);
    this.heroSprite.setScale((cellSize / 173) * HERO_SCALE_MULTIPLIER);
    this.renderBackdrop();
    this.renderBoard();
    this.layoutOverlay();
    this.layoutDebugButton();
    this.emitLayout();
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.resolving || this.overlayActive) {
      return;
    }

    const cell = this.pointerToCell(pointer.worldX, pointer.worldY);
    if (cell && this.chain.start(cell)) {
      this.renderBoard();
    }
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown || this.resolving || this.overlayActive) {
      return;
    }

    const cell = this.pointerToCell(pointer.worldX, pointer.worldY);
    if (cell && this.board.isHeroPosition(cell.row, cell.col) && this.chain.getPath().length > 0) {
      this.chain.clear();
      this.renderBoard();
      return;
    }

    if (cell && this.chain.extend(cell)) {
      this.renderBoard();
    }
  }

  private handlePointerUp(): void {
    if (!this.resolving && !this.overlayActive) {
      void this.resolveChain();
    }
  }

  private async resolveChain(): Promise<void> {
    const path = this.chain.finish();
    if (path.length === 0) {
      return;
    }

    this.resolving = true;
    this.chainGraphics.clear();

    const preview = this.buildCollectionPreview(path);
    await this.animateCollection(preview);

    const result = this.board.commitChain(path);
    const nextSnapshot = this.board.createSnapshot();
    this.chain.clear();

    await this.animateBoardSettle(nextSnapshot, result);

    this.snapshot = nextSnapshot;
    this.resolving = false;
    this.renderBackdrop();
    this.renderBoard(true);
    this.emitState();

    this.time.delayedCall(1200, () => {
      if (!this.resolving) {
        this.messageText.setVisible(false);
      }
    });

    if (result.burnoutDefeated) {
      this.showMessage("Burnout defeated. HP fully restored.");
    } else if (result.islandSpawned) {
      this.showMessage("Vacation Island has spawned.");
    }

    if (result.gameOver) {
      const summary = finalizeRunSummary(
        this.runSummary,
        this.snapshot,
        this.board.level.id,
        false
      );

      this.showMessage("Burnout got you.");
      this.time.delayedCall(1000, () => {
        if (this.scene.isActive(SCENE_KEYS.ui)) {
          this.scene.stop(SCENE_KEYS.ui);
        }

        this.scene.start(SCENE_KEYS.gameOver, {
          summary,
          characterKey: this.characterKey,
        });
      });
      return;
    }

    if (result.levelComplete) {
      this.showOutroOverlay();
      return;
    }
  }

  private refreshBoard(skipMessageReset: boolean): void {
    this.snapshot = this.board.createSnapshot();
    if (!skipMessageReset && !this.resolving) {
      this.time.delayedCall(1200, () => {
        if (!this.resolving) {
          this.messageText.setVisible(false);
        }
      });
    }

    this.renderBackdrop();
    this.renderBoard(true);
    this.emitState();
  }

  private renderBackdrop(): void {
    if (!this.layout) {
      return;
    }

    const { boardX, boardY, boardWidth, boardHeight, cellSize } = this.layout;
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

    for (let row = 0; row < this.board.rows; row += 1) {
      for (let col = 0; col < this.board.cols; col += 1) {
        const x = boardX + col * cellSize;
        const y = boardY + row * cellSize;
        this.boardBackdrop.fillStyle((row + col) % 2 === 0 ? 0x2a1a17 : 0x241613, 0.8);
        this.boardBackdrop.fillRoundedRect(x + 3, y + 3, cellSize - 6, cellSize - 6, 14);
      }
    }
  }

  private renderBoard(forceRebuild = false): void {
    if (!this.layout) {
      return;
    }

    if (forceRebuild) {
      for (const view of this.cellViews.values()) {
        this.destroyCellView(view);
      }
      this.boardContainer.removeAll(true);
      this.cellViews.clear();
    }

    this.chainGraphics.clear();
    this.chainMarkerContainer.removeAll(true);

    const path = this.chain.getPath();
    const pathKey = new Set(path.map((position) => `${position.row}:${position.col}`));
    const activeUids = new Set<number>();

    for (let row = 0; row < this.snapshot.rows; row += 1) {
      for (let col = 0; col < this.snapshot.cols; col += 1) {
        const cell = this.snapshot.grid[row][col];
        if (!cell) {
          continue;
        }

        activeUids.add(cell.uid);
        const position = { row, col };
        const highlighted = pathKey.has(`${row}:${col}`);
        const existingView = this.cellViews.get(cell.uid);

        if (existingView) {
          this.syncCellView(existingView, cell, position, highlighted);
          continue;
        }

        const nextView = this.createCellView(cell, position, highlighted);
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

    this.renderChain(path);
    this.positionHero();
  }

  private createCellView(
    cell: NonNullable<BoardCell>,
    position: Position,
    highlighted: boolean
  ): CellView {
    const view: CellView = {
      container: this.add.container(0, 0),
      highlight: null,
      specialTween: null,
      visualSignature: null,
    };

    this.syncCellView(view, cell, position, highlighted);
    return view;
  }

  private syncCellView(
    view: CellView,
    cell: NonNullable<BoardCell>,
    position: Position,
    highlighted: boolean
  ): void {
    const center = this.cellToWorld(position);
    view.container.setPosition(center.x, center.y);
    const visualSignature = this.buildCellViewSignature(cell);

    if (view.visualSignature !== visualSignature) {
      this.rebuildCellView(view, cell);
      view.visualSignature = visualSignature;
    }

    this.updateCellHighlight(view, highlighted);
  }

  private rebuildCellView(view: CellView, cell: NonNullable<BoardCell>): void {
    if (view.specialTween) {
      view.specialTween.stop();
      view.specialTween = null;
    }

    view.container.removeAll(true);
    view.highlight = null;

    const baseFrame = getCellBaseFrame(cell);

    if (baseFrame) {
      const sprite = this.add.sprite(0, 0, "tiles", baseFrame);
      sprite.setDisplaySize(this.layout.cellSize * 0.94, this.layout.cellSize * 0.94);
      view.container.add(sprite);
    }

    if (cell.kind === "burnout" || cell.kind === "island") {
      const specialFrameBack = this.add.rectangle(
        0,
        0,
        this.layout.cellSize * 0.9,
        this.layout.cellSize * 0.9,
        cell.kind === "burnout" ? 0xff8f5a : 0x6fe2d0,
        0.12
      );
      specialFrameBack.setStrokeStyle(3, cell.kind === "burnout" ? 0xff9d54 : 0x7ff2e0, 0.95);
      view.container.add(specialFrameBack);

      view.specialTween = this.tweens.add({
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
      const overlay = this.add.sprite(0, 0, "tiles", overlayFrame);
      const overlayScale =
        cell.kind === "wildcard"
          ? 0.62
          : cell.kind === "burnout" || cell.kind === "island"
            ? 0.94
            : 0.34;
      if (cell.kind === "burnout" || cell.kind === "island") {
        overlay.setPosition(0, -this.layout.cellSize * 0.02);
      }
      overlay.setDisplaySize(
        this.layout.cellSize * overlayScale,
        this.layout.cellSize * overlayScale
      );
      view.container.add(overlay);
    }

    if (cell.kind === "burnout" || cell.kind === "island") {
      const hpText = this.add
        .text(0, this.layout.cellSize * 0.31, `${cell.hp}`, {
          fontFamily: "Trebuchet MS",
          fontSize: `${Math.max(12, Math.floor(this.layout.cellSize * 0.16))}px`,
          color: "#fff7df",
          stroke: "#3b231a",
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      view.container.add(hpText);
    }
  }

  private updateCellHighlight(view: CellView, highlighted: boolean): void {
    if (highlighted && !view.highlight) {
      view.highlight = this.add.rectangle(
        0,
        0,
        this.layout.cellSize * 0.96,
        this.layout.cellSize * 0.96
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

  private buildCellViewSignature(cell: NonNullable<BoardCell>): string {
    switch (cell.kind) {
      case "tile":
        return `tile:${cell.tileType}:${this.layout.cellSize}`;
      case "wildcard":
        return `wildcard:${this.layout.cellSize}`;
      case "burnout":
        return `burnout:${cell.tileType}:${cell.hp}:${cell.maxHp}:${this.layout.cellSize}`;
      case "island":
        return `island:${cell.hp}:${cell.maxHp}:${this.layout.cellSize}`;
    }
  }

  private destroyCellView(view: CellView): void {
    if (view.specialTween) {
      view.specialTween.stop();
    }

    view.container.destroy();
  }

  private isAdjacentToHero(pos: Position): boolean {
    const h = this.snapshot.hero;
    return Math.abs(pos.row - h.row) <= 1 && Math.abs(pos.col - h.col) <= 1;
  }

  private renderChain(path: Position[]): void {
    if (path.length === 0) {
      return;
    }

    this.chainGraphics.lineStyle(6, 0xffdb7d, 0.95);
    this.chainGraphics.fillStyle(0xffdb7d, 1);

    // When the first tile is adjacent to the hero, draw the line starting from the hero
    const startsFromHero = this.isAdjacentToHero(path[0]);
    const lineOrigin = startsFromHero
      ? this.cellToWorld(this.snapshot.hero)
      : this.cellToWorld(path[0]);
    this.chainGraphics.beginPath();
    this.chainGraphics.moveTo(lineOrigin.x, lineOrigin.y);

    for (const position of path) {
      const point = this.cellToWorld(position);
      this.chainGraphics.lineTo(point.x, point.y);
    }

    this.chainGraphics.strokePath();

    for (const position of path) {
      const point = this.cellToWorld(position);
      this.chainGraphics.fillCircle(point.x, point.y, Math.max(6, this.layout.cellSize * 0.07));
    }

    path.forEach((position, index) => {
      const point = this.cellToWorld(position);
      const marker = this.add.circle(
        point.x,
        point.y,
        Math.max(12, this.layout.cellSize * 0.13),
        0x6f3f23,
        0.96
      );
      marker.setStrokeStyle(3, 0xffdf76, 1);
      const text = this.add
        .text(point.x, point.y - 1, `${index + 1}`, {
          fontFamily: "Trebuchet MS",
          fontSize: `${Math.max(14, Math.floor(this.layout.cellSize * 0.18))}px`,
          fontStyle: "bold",
          color: "#fff4de",
        })
        .setOrigin(0.5);
      this.chainMarkerContainer.add([marker, text]);
    });
  }

  private positionHero(): void {
    const hero = this.cellToWorld(this.snapshot.hero);
    this.heroSprite.setPosition(hero.x, this.getHeroSpriteY(hero.y));
    this.heroSprite.setFlipX(false);
    this.heroSprite.play(`${this.animatedCharKey}_idle`, true);
    this.resetIdleWaveTimer();
  }

  private resetIdleWaveTimer(): void {
    if (this.idleWaveTimer) {
      this.idleWaveTimer.remove();
      this.idleWaveTimer = null;
    }
    // Cancel any pending once-listener from a previous wave
    this.heroSprite.removeListener(
      Phaser.Animations.Events.ANIMATION_COMPLETE,
      this.onIdleWaveComplete,
      this
    );
    // Only start the timer when we're in the regular idle state
    if (!this.resolving && !this.overlayActive) {
      this.idleWaveTimer = this.time.delayedCall(this.IDLE_WAVE_DELAY_MS, () => {
        this.idleWaveTimer = null;
        this.heroSprite.once(
          Phaser.Animations.Events.ANIMATION_COMPLETE,
          this.onIdleWaveComplete,
          this
        );
        this.heroSprite.play(`${this.animatedCharKey}_iso_idle_wave`);
      });
    }
  }

  private onIdleWaveComplete = (): void => {
    this.heroSprite.play(`${this.animatedCharKey}_idle`);
    this.resetIdleWaveTimer();
  };

  private getHeroSpriteY(cellCenterY: number): number {
    return cellCenterY + this.layout.cellSize * HERO_Y_OFFSET_RATIO;
  }

  private buildCollectionPreview(path: Position[]): {
    collected: Position[];
    terminal: Position | null;
    previewMoves: number;
    previewLongest: number;
    scoreSteps: number[];
  } {
    const last = path[path.length - 1];
    const lastCell = this.getSnapshotCell(this.snapshot, last);
    const terminal = isTerminalCell(lastCell) ? last : null;
    const collected = terminal ? path.slice(0, -1) : path.slice();
    const totalScore = collected.length * collected.length * SCORE_FACTOR;

    return {
      collected,
      terminal,
      previewMoves: this.snapshot.moves + 1,
      previewLongest: Math.max(this.snapshot.longestChain, collected.length),
      scoreSteps: buildScoreSteps(totalScore, collected.length),
    };
  }

  private async animateCollection(preview: {
    collected: Position[];
    terminal: Position | null;
    previewMoves: number;
    previewLongest: number;
    scoreSteps: number[];
  }): Promise<void> {
    const previewStats: Record<TileKind, number> = { ...this.snapshot.stats };
    let previewScore = this.snapshot.score;
    let previewHp = this.snapshot.hp;

    const pendingPops: Promise<void>[] = [];
    let previous: Position;

    if (preview.collected.length === 0) return;

    const firstStep = preview.collected[0];
    const adjacent = this.isAdjacentToHero(firstStep);

    if (adjacent) {
      // Hero walks from his current cell — no teleport needed
      previous = { ...this.snapshot.hero };
    } else {
      // Pop out at current position
      const savedScale = this.heroSprite.scaleX;
      await tweenAsync(this, {
        targets: this.heroSprite,
        scaleX: 0,
        scaleY: 0,
        alpha: 0,
        duration: 180,
        ease: "Back.In",
      });
      // Move hero invisibly to the chain start
      const firstPoint = this.cellToWorld(firstStep);
      this.heroSprite.setPosition(firstPoint.x, this.getHeroSpriteY(firstPoint.y));
      this.heroSprite.play(`${this.animatedCharKey}_idle`, true);
      // Pop in
      await tweenAsync(this, {
        targets: this.heroSprite,
        scaleX: savedScale,
        scaleY: savedScale,
        alpha: 1,
        duration: 200,
        ease: "Back.Out",
      });
      // Brief idle pause before running
      await new Promise<void>((resolve) => {
        this.time.delayedCall(200, resolve);
      });
      previous = { ...firstStep };
    }

    for (let index = 0; index < preview.collected.length; index += 1) {
      const step = preview.collected[index];
      const point = this.cellToWorld(step);

      // Adjacent: always move (incl. index=0 hero→firstStep)
      // Non-adjacent: index=0 already at firstStep — collect only, no movement
      const skipMove = !adjacent && index === 0;
      if (!skipMove) {
        const dx = step.col - previous.col;
        const dy = step.row - previous.row;
        this.playHeroRunAnim(dx, dy);
        await tweenAsync(this, {
          targets: this.heroSprite,
          x: point.x,
          y: this.getHeroSpriteY(point.y),
          duration: 220,
          ease: "Linear",
        });
      }

      const cell = this.getSnapshotCell(this.snapshot, step);
      if (cell && isCollectibleCell(cell)) {
        previewScore += preview.scoreSteps[index] ?? 0;
        if (cell.kind === "tile") {
          previewStats[cell.tileType] += 1;
          previewHp = applyPreviewTileEffect(previewHp, cell.tileType);
        } else {
          previewHp = Math.min(MAX_HP, previewHp + 5);
        }

        this.emitState(
          this.buildStatePayload(this.snapshot, {
            hp: previewHp,
            score: previewScore,
            moves: preview.previewMoves,
            longestChain: preview.previewLongest,
            stats: previewStats,
          })
        );

        // Fire tile pop in parallel — hero keeps moving without waiting
        const view = this.cellViews.get(cell.uid);
        if (view) {
          this.cellViews.delete(cell.uid);
          const popPromise = tweenAsync(this, {
            targets: view.container,
            y: view.container.y - this.layout.cellSize * 0.18,
            alpha: 0,
            scaleX: 0.15,
            scaleY: 0.15,
            duration: 220,
            ease: "Back.In",
          }).then(() => {
            this.destroyCellView(view);
          });
          pendingPops.push(popPromise);
        }
      }

      previous = step;
    }

    if (preview.terminal) {
      const terminalCell = this.getSnapshotCell(this.snapshot, preview.terminal);
      if (terminalCell) {
        const view = this.cellViews.get(terminalCell.uid);
        const terminalPoint = this.cellToWorld(preview.terminal);

        // Direction from last collected tile (or hero) toward the terminal cell
        const bumpFrom =
          preview.collected.length > 0
            ? preview.collected[preview.collected.length - 1]
            : this.snapshot.hero;
        const bumpDx = (terminalPoint.x - this.cellToWorld(bumpFrom).x) * 0.28;
        const bumpDy = (terminalPoint.y - this.cellToWorld(bumpFrom).y) * 0.28;

        // Show run anim briefly in the bump direction
        this.playHeroRunAnim(
          preview.terminal.col - bumpFrom.col,
          preview.terminal.row - bumpFrom.row
        );

        // Hero bump + target jiggle in parallel
        const bumpPromise = tweenAsync(this, {
          targets: this.heroSprite,
          x: this.heroSprite.x + bumpDx,
          y: this.heroSprite.y + bumpDy,
          duration: 90,
          ease: "Sine.Out",
          yoyo: true,
        });

        const jigglePromise = view
          ? tweenAsync(this, {
              targets: view.container,
              x: view.container.x + 6,
              duration: 40,
              ease: "Linear",
              yoyo: true,
              repeat: 4,
            })
          : Promise.resolve();

        await Promise.all([bumpPromise, jigglePromise]);
      }
    }

    this.heroSprite.setFlipX(false);
    this.heroSprite.play(`${this.animatedCharKey}_idle`);
    this.resetIdleWaveTimer();

    // Wait for any still-running tile pops before board settle begins
    await Promise.all(pendingPops);
  }

  private async animateBoardSettle(
    nextSnapshot: BoardSnapshot,
    result: CommitResult
  ): Promise<void> {
    const animations: Array<Promise<void>> = [];

    for (const movement of result.movements.sort((a, b) => a.to.row - b.to.row)) {
      const view = this.cellViews.get(movement.uid);
      if (!view) {
        continue;
      }

      const point = this.cellToWorld(movement.to);
      animations.push(
        tweenAsync(this, {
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
      if (!cell) {
        continue;
      }

      const point = this.cellToWorld(spawn.to);
      const view = this.createCellView(cell, spawn.to, false);
      this.boardContainer.add(view.container);
      this.cellViews.set(cell.uid, view);

      if (cell.kind === "tile") {
        view.container.y = this.layout.boardY - this.layout.cellSize * 0.8;
        animations.push(
          tweenAsync(this, {
            targets: view.container,
            y: point.y,
            duration: 210 + spawn.to.row * 22,
            ease: "Bounce.Out",
          })
        );
      } else {
        view.container.setAlpha(0).setScale(0.2);
        animations.push(
          tweenAsync(this, {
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

  private playHeroRunAnim(dx: number, dy: number): void {
    const p = this.animatedCharKey;
    let key: string;
    let flipX = false;

    if (dy < 0) {
      if (dx !== 0) {
        key = `${p}_iso_run_up_right`;
        flipX = dx < 0;
      } else {
        key = `${p}_iso_run_up`;
      }
    } else if (dy > 0) {
      if (dx !== 0) {
        key = `${p}_iso_run_down_left`;
        flipX = dx > 0;
      } else {
        key = `${p}_iso_run_down`;
      }
    } else {
      key = `${p}_iso_run_right`;
      flipX = dx < 0;
    }

    this.heroSprite.setFlipX(flipX);
    this.heroSprite.play(key, true);
  }

  private ensureCharAnimations(): void {
    const atlasKey = this.animatedCharKey;
    const data = this.cache.json.get(`${atlasKey}-data`) as {
      animations: Record<
        string,
        { frames: string[]; frameRate: number; repeat: number; yoyo: boolean }
      >;
    };
    if (!data?.animations) return;
    for (const [animName, animDef] of Object.entries(data.animations)) {
      const key = `${atlasKey}_${animName}`;
      if (this.anims.exists(key)) continue;
      // idle_wave plays once (forward + backward), not in an infinite loop
      const isIdleWave = animName === "iso_idle_wave";
      this.anims.create({
        key,
        frames: animDef.frames.map((f) => ({ key: atlasKey, frame: f })),
        frameRate: animDef.frameRate,
        repeat: isIdleWave ? 0 : animDef.repeat,
        yoyo: animDef.yoyo,
      });
    }
  }

  private cellToWorld(position: Position): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(
      this.layout.boardX + position.col * this.layout.cellSize + this.layout.cellSize / 2,
      this.layout.boardY + position.row * this.layout.cellSize + this.layout.cellSize / 2
    );
  }

  private pointerToCell(x: number, y: number): Position | null {
    const localX = x - this.layout.boardX;
    const localY = y - this.layout.boardY;

    if (
      localX < 0 ||
      localY < 0 ||
      localX >= this.layout.boardWidth ||
      localY >= this.layout.boardHeight
    ) {
      return null;
    }

    const inset = Math.max(6, this.layout.cellSize * CELL_SELECTION_INSET_RATIO);
    const cellLocalX = localX % this.layout.cellSize;
    const cellLocalY = localY % this.layout.cellSize;

    if (
      cellLocalX < inset ||
      cellLocalX > this.layout.cellSize - inset ||
      cellLocalY < inset ||
      cellLocalY > this.layout.cellSize - inset
    ) {
      return null;
    }

    return {
      row: Math.floor(localY / this.layout.cellSize),
      col: Math.floor(localX / this.layout.cellSize),
    };
  }

  private getSnapshotCell(snapshot: BoardSnapshot, position: Position): BoardCell {
    return snapshot.grid[position.row]?.[position.col] ?? null;
  }

  private buildStatePayload(
    snapshot: BoardSnapshot,
    overrides?: Partial<{
      hp: number;
      score: number;
      moves: number;
      longestChain: number;
      stats: Record<TileKind, number>;
      objectiveLines: string[];
    }>
  ): UiStatePayload {
    const objectiveLines =
      overrides?.objectiveLines ??
      (snapshot.burnoutCount > 0
        ? [`${snapshot.burnoutCount} burnout remaining`, "Defeat burnouts to unlock the island"]
        : snapshot.islandActive
          ? ["Vacation Island active", `Island HP: ${snapshot.islandHp ?? 0}`]
          : ["Board running", "Start a chain next to the hero"]);

    const stats = overrides?.stats ?? snapshot.stats;

    return {
      levelTitle: this.board.level.title,
      levelNumber: this.board.level.id,
      hp: overrides?.hp ?? snapshot.hp,
      maxHp: MAX_HP,
      score: overrides?.score ?? snapshot.score,
      moves: overrides?.moves ?? snapshot.moves,
      longestChain: overrides?.longestChain ?? snapshot.longestChain,
      stats: Object.entries(stats).map(([key, value]) => ({
        label: TILE_LABELS[key as keyof typeof TILE_LABELS],
        value,
      })),
      objectiveLines,
    };
  }

  private emitState(payload?: UiStatePayload): void {
    this.events.emit("stateChanged", payload ?? this.buildStatePayload(this.snapshot));
  }

  private emitLayout(): void {
    this.events.emit("layoutChanged", this.layout);
  }

  public syncUi(): void {
    if (!this.layout || !this.snapshot) {
      return;
    }

    this.emitLayout();
    this.emitState();
  }

  private showMessage(message: string): void {
    this.messageText.setText(message);
    this.messageText.setVisible(true);
  }

  private createOverlayUi(): void {
    this.overlayContainer = this.add.container(0, 0).setDepth(200).setVisible(false);
    this.overlayGraphics = this.add.graphics();
    this.overlayTitleText = this.add.text(0, 0, "", {
      fontFamily: "Trebuchet MS",
      fontSize: "42px",
      fontStyle: "bold",
      color: "#fff3dc",
      align: "center",
    });
    this.overlayBodyText = this.add.text(0, 0, "", {
      fontFamily: "Trebuchet MS",
      fontSize: "24px",
      color: "#ffe7cc",
      align: "center",
      wordWrap: { width: 620 },
      lineSpacing: 10,
    });
    this.overlayButtonGraphics = this.add.graphics();
    this.overlayButtonLabel = this.add.text(0, 0, "", {
      fontFamily: "Trebuchet MS",
      fontSize: "26px",
      fontStyle: "bold",
      color: "#fff4de",
    });
    this.overlayButtonZone = this.add.zone(0, 0, 300, 76).setInteractive({ useHandCursor: true });
    this.overlayButtonZone.on("pointerdown", () => {
      this.overlayAction?.();
    });
    this.overlayContainer.add([
      this.overlayGraphics,
      this.overlayTitleText,
      this.overlayBodyText,
      this.overlayButtonGraphics,
      this.overlayButtonLabel,
      this.overlayButtonZone,
    ]);
  }

  private createDebugUi(): void {
    this.skipButtonContainer = this.add.container(0, 0).setDepth(190).setVisible(DEBUG_MODE);
    this.skipButtonGraphics = this.add.graphics();
    this.skipButtonLabel = this.add.text(0, 0, "Skip Level", {
      fontFamily: "Trebuchet MS",
      fontSize: "18px",
      fontStyle: "bold",
      color: "#ffe7cc",
    });
    this.skipButtonZone = this.add.zone(0, 0, 140, 40).setInteractive({ useHandCursor: true });
    this.skipButtonZone.on("pointerdown", () => {
      if (!this.resolving && !this.overlayActive) {
        this.showOutroOverlay();
      }
    });
    this.skipButtonContainer.add([
      this.skipButtonGraphics,
      this.skipButtonLabel,
      this.skipButtonZone,
    ]);
  }

  private layoutOverlay(): void {
    if (!this.layout) {
      return;
    }

    const { viewportWidth, viewportHeight } = this.layout;
    const panelWidth = Math.min(720, viewportWidth - 48);
    const panelHeight = Math.min(420, viewportHeight - 96);
    const panelX = (viewportWidth - panelWidth) / 2;
    const panelY = (viewportHeight - panelHeight) / 2;

    this.overlayGraphics.clear();
    this.overlayGraphics.fillStyle(0x140b09, 0.72);
    this.overlayGraphics.fillRect(0, 0, viewportWidth, viewportHeight);
    this.overlayGraphics.fillStyle(0x4a2a24, 0.96);
    this.overlayGraphics.lineStyle(3, 0x8f6457, 1);
    this.overlayGraphics.fillRoundedRect(panelX, panelY, panelWidth, panelHeight, 28);
    this.overlayGraphics.strokeRoundedRect(panelX, panelY, panelWidth, panelHeight, 28);

    this.overlayTitleText.setPosition(viewportWidth / 2, panelY + 34).setOrigin(0.5, 0);
    this.overlayBodyText
      .setPosition(viewportWidth / 2, panelY + 110)
      .setOrigin(0.5, 0)
      .setWordWrapWidth(panelWidth - 84);

    const buttonWidth = 320;
    const buttonHeight = 76;
    const buttonX = viewportWidth / 2 - buttonWidth / 2;
    const buttonY = panelY + panelHeight - 108;
    this.overlayButtonGraphics.clear();
    this.overlayButtonGraphics.fillStyle(0x603126, 0.98);
    this.overlayButtonGraphics.lineStyle(3, 0xa47a63, 1);
    this.overlayButtonGraphics.fillRoundedRect(buttonX, buttonY, buttonWidth, buttonHeight, 24);
    this.overlayButtonGraphics.strokeRoundedRect(buttonX, buttonY, buttonWidth, buttonHeight, 24);
    this.overlayButtonLabel
      .setPosition(viewportWidth / 2, buttonY + buttonHeight / 2)
      .setOrigin(0.5);
    this.overlayButtonZone.setPosition(viewportWidth / 2, buttonY + buttonHeight / 2);
  }

  private layoutDebugButton(): void {
    if (!this.layout) {
      return;
    }

    this.skipButtonGraphics.clear();
    this.skipButtonGraphics.fillStyle(0x4f2a21, 0.92);
    this.skipButtonGraphics.lineStyle(2, 0x8f6457, 1);
    this.skipButtonGraphics.fillRoundedRect(-70, -20, 140, 40, 16);
    this.skipButtonGraphics.strokeRoundedRect(-70, -20, 140, 40, 16);
    this.skipButtonLabel.setOrigin(0.5);
    this.skipButtonZone.setPosition(0, 0);
    this.skipButtonContainer.setPosition(
      this.layout.viewportWidth / 2,
      this.layout.viewportHeight - 24
    );
    this.skipButtonContainer.setVisible(DEBUG_MODE && !this.overlayActive);
  }

  private showIntroOverlay(): void {
    this.showNarrativeOverlay(
      this.board.level.title,
      this.board.level.intro,
      this.board.level.introButtonLabel,
      () => {
        this.hideNarrativeOverlay();
      }
    );
  }

  private showOutroOverlay(): void {
    const nextLevel = this.levelIndex + 1;
    this.showNarrativeOverlay(
      `${this.board.level.title} complete`,
      this.board.level.outro,
      this.board.level.outroButtonLabel,
      () => {
        this.hideNarrativeOverlay();
        if (nextLevel < LEVELS.length) {
          const nextRunSummary = finalizeRunSummary(
            this.runSummary,
            this.snapshot,
            this.board.level.id,
            true
          );

          this.scene.restart({
            levelIndex: nextLevel,
            characterKey: this.characterKey,
            runSummary: nextRunSummary,
          });
          return;
        }

        const finalRunSummary = finalizeRunSummary(
          this.runSummary,
          this.snapshot,
          this.board.level.id,
          true
        );

        if (this.scene.isActive(SCENE_KEYS.ui)) {
          this.scene.stop(SCENE_KEYS.ui);
        }

        this.scene.start(SCENE_KEYS.victory, {
          summary: finalRunSummary,
          characterKey: this.characterKey,
        });
      }
    );
  }

  private showNarrativeOverlay(
    title: string,
    body: string,
    buttonLabel: string,
    action: () => void
  ): void {
    this.scene.bringToTop(SCENE_KEYS.game);
    this.overlayActive = true;
    this.overlayAction = action;
    this.overlayTitleText.setText(title);
    this.overlayBodyText.setText(body);
    this.overlayButtonLabel.setText(buttonLabel);
    this.overlayButtonZone.setInteractive({ useHandCursor: true });
    this.overlayContainer.setVisible(true);
    this.messageText.setVisible(false);
    this.layoutOverlay();
    this.layoutDebugButton();
  }

  private hideNarrativeOverlay(): void {
    this.overlayActive = false;
    this.overlayAction = null;
    this.overlayButtonZone.disableInteractive();
    this.overlayContainer.setVisible(false);
    if (this.scene.isActive(SCENE_KEYS.ui)) {
      this.scene.bringToTop(SCENE_KEYS.ui);
    }
    this.layoutDebugButton();
  }
}

function isTerminalCell(cell: BoardCell): boolean {
  return Boolean(cell && (cell.kind === "burnout" || cell.kind === "island"));
}

function isCollectibleCell(cell: BoardCell): boolean {
  return Boolean(cell && (cell.kind === "tile" || cell.kind === "wildcard"));
}

function applyPreviewTileEffect(hp: number, tileType: TileKind): number {
  const delta = HEALING_TILE_KINDS.has(tileType) ? 1 : -1;
  return Math.max(0, Math.min(MAX_HP, hp + delta));
}

function buildScoreSteps(totalScore: number, count: number): number[] {
  if (count === 0) {
    return [];
  }

  let previous = 0;
  const steps: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const next = Math.round(((index + 1) / count) * totalScore);
    steps.push(next - previous);
    previous = next;
  }

  return steps;
}

function tweenAsync(
  scene: Phaser.Scene,
  config: Phaser.Types.Tweens.TweenBuilderConfig
): Promise<void> {
  return new Promise((resolve) => {
    scene.tweens.add({
      ...config,
      onComplete: () => resolve(),
    });
  });
}
