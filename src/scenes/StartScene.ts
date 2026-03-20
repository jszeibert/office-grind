import Phaser from "phaser";
import { GAME_VERSION, SCENE_KEYS } from "@/constants";

export class StartScene extends Phaser.Scene {
  private selectedCharacter: "char" | "char-female" = "char";
  private startButtonGraphics!: Phaser.GameObjects.Graphics;
  private characterCards: Array<{
    key: "char" | "char-female";
    frame: Phaser.GameObjects.Rectangle;
    label: Phaser.GameObjects.Text;
  }> = [];

  constructor() {
    super(SCENE_KEYS.start);
  }

  create(): void {
    const { width, height } = this.scale.gameSize;

    if (this.scene.isActive(SCENE_KEYS.ui)) {
      this.scene.stop(SCENE_KEYS.ui);
    }

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x4b2418, 0x34140f, 0x1c0f0c, 0x120907, 1);
    bg.fillRect(0, 0, width, height);

    bg.fillStyle(0x7d3d2a, 0.14);
    bg.fillCircle(width * 0.18, height * 0.18, 180);
    bg.fillCircle(width * 0.82, height * 0.26, 220);
    bg.fillCircle(width * 0.5, height * 0.82, 260);

    this.add
      .text(width / 2, 112, "OFFICE GRIND", {
        fontFamily: "Trebuchet MS",
        fontSize: "64px",
        fontStyle: "bold",
        color: "#fff3dc",
        stroke: "#882f1d",
        strokeThickness: 14,
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        216,
        [
          "Der erste Job ist gefunden, der Schreibtisch noch aufgeraeumt und die Hoffnung gross.",
          "Doch schon bald wird klar: Zwischen Mails, Meetings und Kaffeedurst ist Urlaub",
          "kein Luxus, sondern das eigentliche Karriereziel.",
        ].join("\n"),
        {
          fontFamily: "Trebuchet MS",
          fontSize: "22px",
          color: "#fff2d7",
          align: "center",
          lineSpacing: 8,
        }
      )
      .setOrigin(0.5);

    this.add
      .text(width / 2, 332, "So ueberlebst du den Arbeitstag", {
        fontFamily: "Trebuchet MS",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#ffe5c4",
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        378,
        [
          "Verbinde gleiche Aufgabenketten, sammele unterwegs Energie und halte Burnouts auf Abstand.",
          "Wenn alle Burnouts erledigt sind, taucht die Vacation Island auf und der naechste Urlaub ist zum Greifen nah.",
        ].join("\n"),
        {
          fontFamily: "Trebuchet MS",
          fontSize: "18px",
          color: "#f6dcc2",
          align: "center",
          lineSpacing: 6,
        }
      )
      .setOrigin(0.5);

    this.add
      .text(width / 2, 454, "Waehle deinen Charakter", {
        fontFamily: "Trebuchet MS",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#ffe5c4",
      })
      .setOrigin(0.5);

    this.createCharacterOption(width / 2 - 160, 580, "char", "Excel Excalibur");
    this.createCharacterOption(width / 2 + 160, 580, "char-female", "Queen of Spreadsheets");
    this.refreshCharacterSelection();

    this.startButtonGraphics = this.add.graphics();
    this.drawStartButton(width, height);

    const startLabel = this.add
      .text(width / 2, height - 138, "Start Game", {
        fontFamily: "Trebuchet MS",
        fontSize: "28px",
        fontStyle: "bold",
        color: "#fff4de",
      })
      .setOrigin(0.5);

    const start = (): void => {
      this.scene.start(SCENE_KEYS.game, {
        levelIndex: 0,
        characterKey: this.selectedCharacter,
      });
    };

    const startHitbox = this.add
      .zone(width / 2, height - 138, 300, 84)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    startHitbox.on("pointerdown", start);

    startHitbox.on("pointerover", () => {
      startLabel.setScale(1.03);
    });
    startHitbox.on("pointerout", () => {
      startLabel.setScale(1);
    });

    this.input.keyboard?.once("keydown-SPACE", start);
    this.input.keyboard?.once("keydown-ENTER", start);

    this.add
      .text(width - 16, height - 16, `v${GAME_VERSION}`, {
        fontFamily: "Trebuchet MS",
        fontSize: "14px",
        color: "#8e6d5a",
      })
      .setOrigin(1, 1);
  }

  private createCharacterOption(
    x: number,
    y: number,
    key: "char" | "char-female",
    label: string
  ): void {
    const frame = this.add
      .rectangle(x, y, 236, 212, 0x4b2a22, 0.92)
      .setStrokeStyle(3, 0x8e6d5a, 1)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    this.add.sprite(x, y - 16, key, "front").setScale(0.44);
    const labelText = this.add
      .text(x, y + 84, label, {
        fontFamily: "Trebuchet MS",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#fff3dc",
        align: "center",
        wordWrap: { width: 210 },
      })
      .setOrigin(0.5);

    frame.on("pointerdown", () => {
      this.selectedCharacter = key;
      this.refreshCharacterSelection();
    });

    this.characterCards.push({ key, frame, label: labelText });
  }

  private refreshCharacterSelection(): void {
    for (const card of this.characterCards) {
      const selected = card.key === this.selectedCharacter;
      card.frame.setStrokeStyle(4, selected ? 0xffd067 : 0x8e6d5a, 1);
      card.frame.setFillStyle(selected ? 0x62352a : 0x4b2a22, 0.95);
      card.label.setColor(selected ? "#ffd067" : "#fff3dc");
    }
  }

  private drawStartButton(width: number, height: number): void {
    this.startButtonGraphics.clear();
    this.startButtonGraphics.fillStyle(0x5a2e22, 0.96);
    this.startButtonGraphics.lineStyle(3, 0x9a6d56, 1);
    this.startButtonGraphics.fillRoundedRect(width / 2 - 150, height - 180, 300, 84, 24);
    this.startButtonGraphics.strokeRoundedRect(width / 2 - 150, height - 180, 300, 84, 24);
  }
}
