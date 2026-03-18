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
import { LEVELS, getLevelConfig } from "@/levels/LevelConfig";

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

export class GameScene extends Phaser.Scene {
  private levelIndex = 0;
  private characterKey: "char" | "char-female" = "char";
  private board!: BoardState;
  private chain!: ChainManager;
  private layout!: LayoutState;
  private boardContainer!: Phaser.GameObjects.Container;
  private boardBackdrop!: Phaser.GameObjects.Graphics;
  private chainGraphics!: Phaser.GameObjects.Graphics;
  private heroSprite!: Phaser.GameObjects.Sprite;
  private messageText!: Phaser.GameObjects.Text;
  private snapshot!: BoardSnapshot;
  private cellViews = new Map<number, Phaser.GameObjects.Container>();
  private resolving = false;

  constructor() {
    super(SCENE_KEYS.game);
  }

  init(data: GameSceneInitData): void {
    this.levelIndex = data.levelIndex ?? 0;
    this.characterKey = data.characterKey ?? this.characterKey;
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#1c120f");

    this.board = new BoardState(getLevelConfig(this.levelIndex));
    this.chain = new ChainManager(this.board);
    this.snapshot = this.board.createSnapshot();

    this.boardBackdrop = this.add.graphics();
    this.boardContainer = this.add.container(0, 0);
    this.chainGraphics = this.add.graphics();
    this.heroSprite = this.add.sprite(0, 0, this.characterKey, "idle");
    this.heroSprite.setOrigin(0.5, 0.82).setDepth(20);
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

    this.input.on("pointerdown", this.handlePointerDown, this);
    this.input.on("pointermove", this.handlePointerMove, this);
    this.input.on("pointerup", this.handlePointerUp, this);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    if (!this.scene.isActive(SCENE_KEYS.ui)) {
      this.scene.launch(SCENE_KEYS.ui);
    }

    this.handleResize();
    this.refreshBoard(true);
    this.syncUi();
    this.showMessage(this.board.level.intro);
  }

  private handleResize(): void {
    const viewportWidth = this.scale.gameSize.width;
    const viewportHeight = this.scale.gameSize.height;
    const orientation = getViewportOrientation(viewportWidth, viewportHeight);
    const outerPadding = 24;
    const topPadding = orientation === "portrait" ? 246 : 186;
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
    this.heroSprite.setScale(cellSize / 230);
    this.renderBackdrop();
    this.renderBoard();
    this.emitLayout();
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.resolving) {
      return;
    }

    const cell = this.pointerToCell(pointer.worldX, pointer.worldY);
    if (cell && this.chain.start(cell)) {
      this.renderBoard();
    }
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown || this.resolving) {
      return;
    }

    const cell = this.pointerToCell(pointer.worldX, pointer.worldY);
    if (cell && this.chain.extend(cell)) {
      this.renderBoard();
    }
  }

  private handlePointerUp(): void {
    if (!this.resolving) {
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
    this.renderBoard();
    this.emitState();

    this.time.delayedCall(1200, () => {
      if (!this.resolving) {
        this.messageText.setVisible(false);
      }
    });

    if (result.burnoutDefeated) {
      this.showMessage("Burnout besiegt. HP voll aufgeladen.");
    } else if (result.islandSpawned) {
      this.showMessage("Vacation Island ist gespawnt.");
    }

    if (result.gameOver) {
      this.showMessage("Burnout. Neustart des Levels...");
      this.time.delayedCall(1400, () => {
        this.scene.restart({ levelIndex: this.levelIndex, characterKey: this.characterKey });
      });
      return;
    }

    if (result.levelComplete) {
      const nextLevel = this.levelIndex + 1;
      if (nextLevel < LEVELS.length) {
        this.showMessage(this.board.level.outro);
        this.time.delayedCall(1800, () => {
          this.scene.restart({ levelIndex: nextLevel, characterKey: this.characterKey });
        });
      } else {
        this.showMessage("Urlaub erreicht. Das Spiel ist geschafft.");
      }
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
    this.renderBoard();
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

  private renderBoard(): void {
    if (!this.layout) {
      return;
    }

    this.boardContainer.removeAll(true);
    this.cellViews.clear();
    this.chainGraphics.clear();

    const path = this.chain.getPath();
    const pathKey = new Set(path.map((position) => `${position.row}:${position.col}`));

    for (let row = 0; row < this.snapshot.rows; row += 1) {
      for (let col = 0; col < this.snapshot.cols; col += 1) {
        const cell = this.snapshot.grid[row][col];
        if (!cell) {
          continue;
        }

        const container = this.createCellContainer(
          cell,
          { row, col },
          pathKey.has(`${row}:${col}`)
        );
        this.boardContainer.add(container);
        this.cellViews.set(cell.uid, container);
      }
    }

    this.renderChain(path);
    this.positionHero();
  }

  private createCellContainer(
    cell: NonNullable<BoardCell>,
    position: Position,
    highlighted: boolean
  ): Phaser.GameObjects.Container {
    const center = this.cellToWorld(position);
    const container = this.add.container(center.x, center.y);
    const baseFrame = getCellBaseFrame(cell);

    if (baseFrame) {
      const sprite = this.add.sprite(0, 0, "tiles", baseFrame);
      sprite.setDisplaySize(this.layout.cellSize * 0.94, this.layout.cellSize * 0.94);
      container.add(sprite);
    }

    const overlayFrame = getCellOverlayFrame(cell);
    if (overlayFrame) {
      const overlay = this.add.sprite(0, 0, "tiles", overlayFrame);
      const overlayScale = cell.kind === "wildcard" ? 0.28 : 0.34;
      overlay.setDisplaySize(
        this.layout.cellSize * overlayScale,
        this.layout.cellSize * overlayScale
      );
      container.add(overlay);
    }

    if (cell.kind === "burnout" || cell.kind === "island") {
      const hpText = this.add
        .text(0, this.layout.cellSize * 0.23, `${cell.hp}`, {
          fontFamily: "Trebuchet MS",
          fontSize: `${Math.max(12, Math.floor(this.layout.cellSize * 0.15))}px`,
          color: "#fff7df",
          stroke: "#3b231a",
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      container.add(hpText);
    }

    if (highlighted) {
      const highlight = this.add.rectangle(
        0,
        0,
        this.layout.cellSize * 0.96,
        this.layout.cellSize * 0.96
      );
      highlight.setStrokeStyle(4, 0xffdf76, 1);
      container.add(highlight);
    }

    return container;
  }

  private renderChain(path: Position[]): void {
    if (path.length === 0) {
      return;
    }

    this.chainGraphics.lineStyle(6, 0xffdb7d, 0.95);
    this.chainGraphics.fillStyle(0xffdb7d, 1);

    const heroCenter = this.cellToWorld(this.snapshot.hero);
    this.chainGraphics.beginPath();
    this.chainGraphics.moveTo(heroCenter.x, heroCenter.y);

    for (const position of path) {
      const point = this.cellToWorld(position);
      this.chainGraphics.lineTo(point.x, point.y);
    }

    this.chainGraphics.strokePath();

    for (const position of path) {
      const point = this.cellToWorld(position);
      this.chainGraphics.fillCircle(point.x, point.y, Math.max(6, this.layout.cellSize * 0.07));
    }
  }

  private positionHero(): void {
    const hero = this.cellToWorld(this.snapshot.hero);
    this.heroSprite.setPosition(hero.x, hero.y + this.layout.cellSize * 0.18);
    this.heroSprite.setFrame("idle");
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
    let previous = { ...this.snapshot.hero };

    for (let index = 0; index < preview.collected.length; index += 1) {
      const step = preview.collected[index];
      const point = this.cellToWorld(step);
      const dx = step.col - previous.col;
      const dy = step.row - previous.row;
      this.heroSprite.setFrame(this.getHeroFrame(dx, dy));
      await tweenAsync(this, {
        targets: this.heroSprite,
        x: point.x,
        y: point.y + this.layout.cellSize * 0.18,
        duration: 110,
        ease: "Sine.Out",
      });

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

        const view = this.cellViews.get(cell.uid);
        if (view) {
          this.cellViews.delete(cell.uid);
          await tweenAsync(this, {
            targets: view,
            y: view.y - this.layout.cellSize * 0.1,
            alpha: 0,
            scaleX: 0.18,
            scaleY: 0.18,
            duration: 90,
            ease: "Back.In",
          });
          view.destroy();
        }
      }

      previous = step;
    }

    if (preview.terminal) {
      const terminalCell = this.getSnapshotCell(this.snapshot, preview.terminal);
      if (terminalCell) {
        const view = this.cellViews.get(terminalCell.uid);
        if (view) {
          await tweenAsync(this, {
            targets: view,
            scaleX: 1.12,
            scaleY: 1.12,
            duration: 90,
            yoyo: true,
            ease: "Sine.InOut",
          });
        }
      }
    }

    this.heroSprite.setFrame("idle");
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
          targets: view,
          x: point.x,
          y: point.y,
          duration: 130 + Math.abs(movement.to.row - movement.from.row) * 55,
          ease: "Bounce.Out",
        })
      );
    }

    for (const spawn of result.spawns) {
      const cell = findCellByUid(nextSnapshot, spawn.uid);
      if (!cell) {
        continue;
      }

      const point = this.cellToWorld(spawn.to);
      const container = this.createCellContainer(cell, spawn.to, false);
      this.boardContainer.add(container);
      this.cellViews.set(cell.uid, container);

      if (cell.kind === "tile") {
        container.y = this.layout.boardY - this.layout.cellSize * 0.8;
        animations.push(
          tweenAsync(this, {
            targets: container,
            y: point.y,
            duration: 210 + spawn.to.row * 22,
            ease: "Bounce.Out",
          })
        );
      } else {
        container.setAlpha(0).setScale(0.2);
        animations.push(
          tweenAsync(this, {
            targets: container,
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

  private getHeroFrame(dx: number, dy: number): string {
    if (dy < 0) {
      if (dx < 0) {
        return "back_left";
      }
      if (dx > 0) {
        return "back_right";
      }
      return "back";
    }

    if (dy > 0) {
      if (dx < 0) {
        return "front_left";
      }
      if (dx > 0) {
        return "front_right";
      }
      return "front";
    }

    if (dx < 0) {
      return "left";
    }

    if (dx > 0) {
      return "right";
    }

    return "idle";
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
        ? [`${snapshot.burnoutCount} Burnout offen`, "Burnouts besiegen, dann Insel freischalten"]
        : snapshot.islandActive
          ? ["Vacation Island aktiv", `Island HP: ${snapshot.islandHp ?? 0}`]
          : ["Board laeuft", "Kette neben dem Held starten"]);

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
}

function findCellByUid(snapshot: BoardSnapshot, uid: number): NonNullable<BoardCell> | null {
  for (const row of snapshot.grid) {
    for (const cell of row) {
      if (cell?.uid === uid) {
        return cell;
      }
    }
  }

  return null;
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
