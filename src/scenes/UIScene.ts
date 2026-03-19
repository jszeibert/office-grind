import Phaser from "phaser";
import { NORMAL_TILE_KINDS, SCENE_KEYS, TILE_FILLED_FRAMES } from "@/constants";
import { GameScene } from "@/scenes/GameScene";

interface LayoutPayload {
  orientation: "portrait" | "landscape";
  viewportWidth: number;
  viewportHeight: number;
  boardX: number;
  boardY: number;
  boardWidth: number;
  boardHeight: number;
}

interface StatePayload {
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

export class UIScene extends Phaser.Scene {
  private layout: LayoutPayload | null = null;
  private state: StatePayload | null = null;
  private gameScene: GameScene | null = null;
  private panelGraphics!: Phaser.GameObjects.Graphics;
  private titleText!: Phaser.GameObjects.Text;
  private subtitleText!: Phaser.GameObjects.Text;
  private hpLabelText!: Phaser.GameObjects.Text;
  private hpValueText!: Phaser.GameObjects.Text;
  private footerText!: Phaser.GameObjects.Text;
  private longestText!: Phaser.GameObjects.Text;
  private taskTitleText!: Phaser.GameObjects.Text;
  private headerLabelTexts: Phaser.GameObjects.Text[] = [];
  private headerValueTexts: Phaser.GameObjects.Text[] = [];
  private taskIcons: Phaser.GameObjects.Sprite[] = [];
  private taskLabelTexts: Phaser.GameObjects.Text[] = [];
  private taskValueTexts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super(SCENE_KEYS.ui);
  }

  create(): void {
    this.cleanupGameSceneListeners();
    this.panelGraphics = this.add.graphics().setDepth(40);
    this.titleText = this.add
      .text(0, 0, "OFFICE GRIND", {
        fontFamily: "Trebuchet MS",
        fontSize: "52px",
        fontStyle: "bold",
        color: "#fff2dd",
        stroke: "#8f331d",
        strokeThickness: 12,
      })
      .setDepth(41);
    this.subtitleText = this.makeText(41, 22);
    this.hpLabelText = this.makeText(41, 18, true);
    this.hpValueText = this.makeText(41, 18, true);
    this.footerText = this.makeText(41, 18);
    this.longestText = this.makeText(41, 18, true);
    this.taskTitleText = this.makeText(41, 24, true);
    this.headerLabelTexts = Array.from({ length: 3 }, () => this.makeText(41, 16));
    this.headerValueTexts = Array.from({ length: 3 }, () => this.makeText(41, 30, true));
    this.taskIcons = NORMAL_TILE_KINDS.map((kind) =>
      this.add.sprite(0, 0, "tiles", TILE_FILLED_FRAMES[kind]).setDepth(41)
    );
    this.taskLabelTexts = NORMAL_TILE_KINDS.map(() => this.makeText(41, 18, true));
    this.taskValueTexts = NORMAL_TILE_KINDS.map(() => this.makeText(41, 18, true));

    this.gameScene = this.scene.get(SCENE_KEYS.game) as GameScene;
    this.gameScene.events.on("layoutChanged", this.onLayoutChanged, this);
    this.gameScene.events.on("stateChanged", this.onStateChanged, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.handleDestroy, this);
    this.gameScene.syncUi();
  }

  private handleShutdown(): void {
    this.cleanupGameSceneListeners();
  }

  private handleDestroy(): void {
    this.cleanupGameSceneListeners();
  }

  private cleanupGameSceneListeners(): void {
    if (!this.gameScene) {
      return;
    }

    this.gameScene.events.off("layoutChanged", this.onLayoutChanged, this);
    this.gameScene.events.off("stateChanged", this.onStateChanged, this);
    this.gameScene = null;
  }

  private makeText(depth: number, fontSize = 20, bold = false): Phaser.GameObjects.Text {
    return this.add
      .text(0, 0, "", {
        fontFamily: "Trebuchet MS",
        fontSize: `${fontSize}px`,
        fontStyle: bold ? "bold" : "normal",
        color: "#fff2d7",
        wordWrap: { width: 260 },
      })
      .setDepth(depth);
  }

  private onLayoutChanged(payload: LayoutPayload): void {
    this.layout = payload;
    this.redraw();
  }

  private onStateChanged(payload: StatePayload): void {
    this.state = payload;
    this.redraw();
  }

  private redraw(): void {
    if (!this.layout || !this.state) {
      return;
    }
    this.panelGraphics.clear();
    if (this.layout.orientation === "landscape") {
      this.drawLandscapeHud();
      return;
    }

    this.drawPortraitHud();
  }

  private drawLandscapeHud(): void {
    if (!this.layout || !this.state) {
      return;
    }

    const { viewportWidth, boardX, boardY, boardWidth, boardHeight } = this.layout;
    const tasksX = boardX + boardWidth + 24;
    const tasksWidth = viewportWidth - tasksX - 24;

    this.titleText.setOrigin(0, 0).setPosition(24, 18);
    this.subtitleText
      .setText(`Level ${this.state.levelNumber} · ${this.state.levelTitle}`)
      .setPosition(28, 86)
      .setOrigin(0, 0);

    this.drawTopCards(tasksX - 20, 26, 126, [
      { label: "LEVEL", value: `${this.state.levelNumber}` },
      { label: "SCORE", value: `${this.state.score}` },
      { label: "MOVES", value: `${this.state.moves}` },
    ]);

    this.drawHealthBar(16, 124, tasksX - 32, 66);

    this.panelGraphics.fillStyle(0x3a241f, 0.92);
    this.panelGraphics.lineStyle(2, 0x71524a, 1);
    this.panelGraphics.fillRoundedRect(tasksX, boardY, tasksWidth, Math.max(260, boardHeight), 24);
    this.panelGraphics.strokeRoundedRect(
      tasksX,
      boardY,
      tasksWidth,
      Math.max(260, boardHeight),
      24
    );

    this.taskTitleText
      .setText("TASKS")
      .setPosition(tasksX + tasksWidth / 2, boardY + 18)
      .setOrigin(0.5, 0);
    this.layoutTaskRows(tasksX + 18, boardY + 66, tasksWidth - 36, 48);

    this.longestText
      .setText(`Longest Chain ${this.state.longestChain}`)
      .setPosition(tasksX + 18, boardY + Math.max(260, boardHeight) - 86)
      .setOrigin(0, 0);

    this.footerText
      .setText(this.state.objectiveLines.join(" · "))
      .setStyle({ wordWrap: { width: tasksWidth - 36 } })
      .setPosition(tasksX + 18, boardY + Math.max(260, boardHeight) - 52)
      .setOrigin(0, 0);
  }

  private drawPortraitHud(): void {
    if (!this.layout || !this.state) {
      return;
    }

    const { viewportWidth, boardY, boardHeight, viewportHeight } = this.layout;
    const margin = 18;
    const gap = 12;
    const cardWidth = (viewportWidth - margin * 2 - gap * 2) / 3;

    this.titleText.setOrigin(0.5, 0).setPosition(viewportWidth / 2, 18);
    this.subtitleText
      .setText(`Level ${this.state.levelNumber} · ${this.state.levelTitle}`)
      .setPosition(viewportWidth / 2, 84)
      .setOrigin(0.5, 0);

    this.drawTopCards(viewportWidth - margin, 118, cardWidth, [
      { label: "LEVEL", value: `${this.state.levelNumber}` },
      { label: "SCORE", value: `${this.state.score}` },
      { label: "MOVES", value: `${this.state.moves}` },
    ]);

    this.drawHealthBar(16, 196, viewportWidth - 32, 64);

    const panelY = boardY + boardHeight + 18;
    const panelHeight = viewportHeight - panelY - 16;
    this.panelGraphics.fillStyle(0x3a241f, 0.92);
    this.panelGraphics.lineStyle(2, 0x71524a, 1);
    this.panelGraphics.fillRoundedRect(16, panelY, viewportWidth - 32, panelHeight, 24);
    this.panelGraphics.strokeRoundedRect(16, panelY, viewportWidth - 32, panelHeight, 24);

    this.taskTitleText
      .setText("TASKS")
      .setPosition(38, panelY + 18)
      .setOrigin(0, 0);
    this.longestText
      .setText(`Longest Chain ${this.state.longestChain}`)
      .setPosition(viewportWidth - 34, panelY + 18)
      .setOrigin(1, 0);

    this.layoutTaskRows(30, panelY + 58, viewportWidth - 60, 40, true);

    this.footerText
      .setText(this.state.objectiveLines.join(" · "))
      .setStyle({ wordWrap: { width: viewportWidth - 72 } })
      .setPosition(26, panelY + 192)
      .setOrigin(0, 0);
  }

  private drawTopCards(
    rightEdge: number,
    y: number,
    width: number,
    cards: Array<{ label: string; value: string }>
  ): void {
    const gap = 16;
    const totalWidth = cards.length * width + (cards.length - 1) * gap;
    const startX = rightEdge - totalWidth;

    cards.forEach((card, index) => {
      const x = startX + index * (width + gap);
      this.panelGraphics.fillStyle(0x4c2c24, 0.9);
      this.panelGraphics.lineStyle(2, 0x725449, 1);
      this.panelGraphics.fillRoundedRect(x, y, width, 80, 20);
      this.panelGraphics.strokeRoundedRect(x, y, width, 80, 20);

      this.headerLabelTexts[index]
        .setText(card.label)
        .setColor("#cdb6a8")
        .setPosition(x + width / 2, y + 16)
        .setOrigin(0.5, 0);
      this.headerValueTexts[index]
        .setText(card.value)
        .setColor("#ffcf67")
        .setPosition(x + width / 2, y + 36)
        .setOrigin(0.5, 0);
    });
  }

  private drawHealthBar(x: number, y: number, width: number, height: number): void {
    if (!this.state) {
      return;
    }

    const ratio = this.state.hp / this.state.maxHp;
    this.panelGraphics.fillStyle(0x4c2c24, 0.95);
    this.panelGraphics.lineStyle(2, 0x6f5248, 1);
    this.panelGraphics.fillRoundedRect(x, y, width, height, 20);
    this.panelGraphics.strokeRoundedRect(x, y, width, height, 20);
    this.panelGraphics.fillStyle(0x6b473b, 0.95);
    this.panelGraphics.fillRoundedRect(x + 18, y + 38, width - 120, 12, 6);
    this.panelGraphics.fillStyle(0xf06b49, 1);
    this.panelGraphics.fillRoundedRect(x + 18, y + 38, Math.max(20, (width - 120) * ratio), 12, 6);

    this.hpLabelText
      .setText("Energy")
      .setPosition(x + 18, y + 12)
      .setOrigin(0, 0);
    this.hpValueText
      .setText(`${this.state.hp} / ${this.state.maxHp}`)
      .setPosition(x + width - 18, y + 12)
      .setOrigin(1, 0);
  }

  private layoutTaskRows(
    x: number,
    y: number,
    width: number,
    rowHeight: number,
    compact = false
  ): void {
    if (!this.state) {
      return;
    }

    const columnWidth = compact ? width / 2 : width;

    this.state.stats.forEach((item, index) => {
      const icon = this.taskIcons[index];
      const label = this.taskLabelTexts[index];
      const value = this.taskValueTexts[index];
      const column = compact ? index % 2 : 0;
      const row = compact ? Math.floor(index / 2) : index;
      const rowX = x + column * columnWidth;
      const rowY = y + row * rowHeight;

      icon
        .setPosition(rowX + 18, rowY + 18)
        .setDisplaySize(compact ? 40 : 44, compact ? 40 : 44)
        .setOrigin(0.5);
      label
        .setText(item.label)
        .setPosition(rowX + (compact ? 48 : 52), rowY + 4)
        .setOrigin(0, 0)
        .setFontSize(compact ? "16px" : "18px");
      value
        .setText(`${item.value}`)
        .setColor("#ffcf67")
        .setPosition(rowX + columnWidth - 10, rowY + 5)
        .setOrigin(1, 0)
        .setFontSize(compact ? "18px" : "22px");
    });
  }
}
