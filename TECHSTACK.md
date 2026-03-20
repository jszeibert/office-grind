# Tech-Stack & Projektstruktur

## Tech-Stack

| Technologie                    | Version | Zweck                        |
| ------------------------------ | ------- | ---------------------------- |
| [Phaser 3](https://phaser.io/) | ^3.88   | Game-Engine (Canvas / WebGL) |
| TypeScript                     | ^5.7    | Sprache                      |
| Vite                           | ^6.2    | Build-Tool & Dev-Server      |

## Wie Phaser funktioniert (Kurzfassung)

Phaser ist eine 2D-Game-Engine für den Browser. Das Grundprinzip:

- **Game:** Das zentrale Objekt, das den Render-Loop und die Scene-Verwaltung steuert.
- **Scenes:** Eigenständige Zustände des Spiels (z.B. Startbildschirm, Spielfeld, Game Over). Jede Scene hat Lifecycle-Methoden: `preload()` (Assets laden), `create()` (Objekte aufbauen), `update()` (Frame-Loop).
- **Game Objects:** Sprites, Text, Grafiken — alles, was auf dem Bildschirm gezeichnet wird.
- **Input:** Phaser verarbeitet Maus-/Touch-Events und stellt sie über `this.input` bereit.

In Office Grind nutzen wir Phaser primär für Rendering, Sprite-Animationen und Input-Handling. Die Spiellogik (Board, Ketten, Scoring) liegt bewusst in eigenen TypeScript-Klassen, getrennt von Phaser.

## Projektstruktur

```
office-grind/
├── index.html                 ← Einstiegspunkt (lädt src/main.ts)
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── assets/                ← Spritesheets & Atlas-JSON-Dateien
│       ├── char-atlas.json
│       └── tiles-atlas.json
└── src/
    ├── main.ts                ← Phaser-Game-Konfiguration & Start
    ├── constants.ts           ← Spielkonstanten (HP, Scoring, Tile-Typen)
    ├── game/
    │   ├── BoardState.ts      ← Grid-Logik, Schwerkraft, Commit
    │   ├── ChainManager.ts    ← Ketten-Validierung & Aufbau
    │   ├── SpawnManager.ts    ← Tile-Spawn-Gewichtung
    │   └── RunSummary.ts      ← Statistiken pro Durchlauf
    ├── levels/
    │   └── LevelConfig.ts     ← Level-Definitionen (Grid-Größe, Burnouts, …)
    └── scenes/
        ├── BootScene.ts       ← Asset-Preloading
        ├── StartScene.ts      ← Startbildschirm / Charakterwahl
        ├── GameScene.ts       ← Hauptspiel (Board-Rendering, Input, Animationen)
        ├── UIScene.ts         ← HUD-Overlay (HP, Score, Stats)
        ├── GameOverScene.ts   ← Game-Over-Bildschirm
        ├── VictoryScene.ts    ← Level-Abschluss / Endscreen
        └── summarySceneUtils.ts ← Gemeinsame Hilfsfunktionen für Summary-Screens
```

## Architektur-Überblick

Die Codebasis trennt **Spiellogik** und **Darstellung**:

- **`src/game/`** enthält die reine Logik (Board, Ketten, Spawning). Diese Klassen haben keine Abhängigkeit zu Phaser und könnten theoretisch auch ohne Engine laufen.
- **`src/scenes/`** enthält die Phaser-Scenes, die für Rendering, Animation und User-Input zuständig sind. Sie nutzen die Game-Klassen als Datenquelle.
- **`src/levels/`** definiert die Level-Konfigurationen (Grid-Größe, erlaubte Tile-Typen, Anzahl Burnouts, Story-Texte).

Der typische Ablauf pro Spielzug:

1. `GameScene` empfängt Pointer-Events (Maus/Touch)
2. `ChainManager` validiert und baut die Kette auf
3. `BoardState.commitChain()` verarbeitet die Kette (Score, HP, Schwerkraft, Nachfüllung)
4. `GameScene` animiert das Ergebnis (Tile-Collection, Held-Bewegung, Gravity-Drop)
