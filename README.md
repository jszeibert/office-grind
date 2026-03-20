# Office Grind 💼

> A browser-based match-3 puzzle game about office life — inspired by a game from my wife and our first software development project together.

## What is it?

You control an office worker on a tile grid, connecting matching tasks into chains to manage your energy (HP). Defeat burnouts, hang in there — and reach the well-deserved Vacation Island.

The story follows your career path: Intern → Junior → Senior. Between levels you treat yourself to a vacation. If your HP drops to zero, burnout wins.

## Play

🎮 **[Play now](https://jszeibert.github.io/office-grind/)**

Runs entirely in the browser (desktop & mobile).

## Background

The original idea for Office Grind came from my wife — a small board-game concept with an office theme and match-3 mechanics. This project grew out of that: our first software project together, where we collaborate on game design, art and code.

## Gameplay overview

- **Grid:** Tile grid (6×6 to 10×10), tiles drop down with gravity.
- **Chains:** Connect adjacent matching tiles by dragging. Wildcards (🍪) allow color switches.
- **HP:** Some tiles drain energy (📧 Emails, 👥 Meetings, 📁 Filing), others heal (☕ Coffee, 💬 Socialising, 🚽 Bathroom).
- **Burnout 🔥:** Enemies with an HP bar — defeat them with chains that end on them.
- **Vacation Island 🏝️:** Appears after all burnouts are defeated. Reduce its HP to zero → level complete!
- **Scoring:** Chain length² × 10 points.

## Levels

| Level | Career stage | Grid  | Burnouts |
| ----- | ------------ | ----- | -------- |
| 1     | Internship   | 6×6   | 1        |
| 2     | Junior       | 8×8   | 1        |
| 3     | Senior       | 10×10 | 2        |

## Documentation

| Document                           | Contents                                                |
| ---------------------------------- | ------------------------------------------------------- |
| [TECHSTACK.md](TECHSTACK.md)       | Project structure, tech stack & how Phaser works        |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Set up the project, start the dev container, contribute |

## License

This project is open source. Details to follow.
