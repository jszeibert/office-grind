# Tech Stack & Project Structure

## Tech Stack

| Technology                     | Version | Purpose                      |
| ------------------------------ | ------- | ---------------------------- |
| [Phaser 3](https://phaser.io/) | ^3.88   | Game engine (Canvas / WebGL) |
| TypeScript                     | ^5.7    | Language                     |
| Vite                           | ^6.2    | Build tool & dev server      |

## How Phaser works (in brief)

Phaser is a 2D game engine for the browser. The core concepts:

- **Game:** The central object that drives the render loop and manages scenes.
- **Scenes:** Independent game states (e.g. start screen, game board, game over). Each scene has lifecycle methods: `preload()` (load assets), `create()` (set up objects), `update()` (frame loop).
- **Game Objects:** Sprites, text, graphics — everything drawn on screen.
- **Input:** Phaser processes mouse/touch events and exposes them via `this.input`.

In Office Grind we use Phaser primarily for rendering, sprite animations and input handling. The game logic (board, chains, scoring) lives in dedicated TypeScript classes, separate from Phaser.

## Project structure

```
office-grind/
├── index.html                 ← Entry point (loads src/main.ts)
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── assets/                ← Spritesheets & atlas JSON files
│       ├── char-atlas.json
│       └── tiles-atlas.json
└── src/
    ├── main.ts                ← Phaser game configuration & bootstrap
    ├── constants.ts           ← Game constants (HP, scoring, tile types)
    ├── game/
    │   ├── BoardState.ts      ← Grid logic, gravity, commit
    │   ├── ChainManager.ts    ← Chain validation & building
    │   ├── SpawnManager.ts    ← Tile spawn weighting
    │   └── RunSummary.ts      ← Per-run statistics
    ├── levels/
    │   └── LevelConfig.ts     ← Level definitions (grid size, burnouts, …)
    └── scenes/
        ├── BootScene.ts       ← Asset preloading
        ├── StartScene.ts      ← Start screen / character selection
        ├── GameScene.ts       ← Main gameplay (board rendering, input, animations)
        ├── UIScene.ts         ← HUD overlay (HP, score, stats)
        ├── GameOverScene.ts   ← Game-over screen
        ├── VictoryScene.ts    ← Level completion / end screen
        └── summarySceneUtils.ts ← Shared helpers for summary screens
```

## Architecture overview

The codebase separates **game logic** from **presentation**:

- **`src/game/`** contains pure logic (board, chains, spawning). These classes have no dependency on Phaser and could theoretically run without the engine.
- **`src/scenes/`** contains the Phaser scenes responsible for rendering, animation and user input. They consume the game classes as data sources.
- **`src/levels/`** defines the level configurations (grid size, allowed tile types, number of burnouts, story text).

Typical flow per turn:

1. `GameScene` receives pointer events (mouse/touch)
2. `ChainManager` validates and builds the chain
3. `BoardState.commitChain()` processes the chain (score, HP, gravity, refill)
4. `GameScene` animates the result (tile collection, hero movement, gravity drop)
