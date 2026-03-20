# Office Grind 💼

> Ein Match-3-Puzzlespiel rund um den Büroalltag — inspiriert von einer Spielidee meiner Frau und unser gemeinsames erstes Software-Entwicklungsprojekt.

## Worum geht's?

Du steuerst einen Büroangestellten durch ein Kachelgitter und verbindest gleichfarbige Aufgaben zu Ketten, um deine Energie (HP) zu managen. Besiege Burnouts, halte durch — und erreiche die wohlverdiente Vacation Island.

Die Story folgt deinem Werdegang im Unternehmen: Praktikant → Junior → Senior. Zwischen den Levels gönnst du dir einen Urlaub. Wenn deine HP auf null fallen, hat der Burnout gewonnen.

## Spielen

🎮 **[Jetzt spielen](https://jszeibert.github.io/office-grind/)**

Das Spiel läuft komplett im Browser (Desktop & Mobile).

## Hintergrund

Die Grundidee für Office Grind stammt von meiner Frau — ein kleines Brettspiel-Konzept mit Büro-Thema und Match-3-Mechanik. Daraus ist dieses Projekt entstanden: unser gemeinsames erstes Softwareprojekt, bei dem wir zusammen Spieldesign, Grafik und Code entwickeln.

## Spielmechanik im Überblick

- **Grid:** Kachelgitter (6×6 bis 10×10), Kacheln fallen per Schwerkraft nach.
- **Ketten:** Verbinde benachbarte gleichfarbige Tiles durch Ziehen. Wildcards (🍪) erlauben Farbwechsel.
- **HP:** Manche Tiles kosten Energie (📧 Emails, 👥 Meetings, 📁 Filing), andere heilen (☕ Coffee, 💬 Socialising, 🚽 Bathroom).
- **Burnout 🔥:** Gegner mit HP-Balken — besiege sie durch Ketten, die an ihnen enden.
- **Vacation Island 🏝️:** Erscheint nach allen Burnouts. Wenn erreicht → Level geschafft!
- **Scoring:** Kettenlänge² × 10 Punkte.

## Level

| Level | Karrierestufe | Grid  | Burnouts |
| ----- | ------------- | ----- | -------- |
| 1     | Praktikum     | 6×6   | 1        |
| 2     | Junior        | 8×8   | 1        |
| 3     | Senior        | 10×10 | 2        |

## Dokumentation

| Dokument                           | Inhalt                                                   |
| ---------------------------------- | -------------------------------------------------------- |
| [TECHSTACK.md](TECHSTACK.md)       | Projektstruktur, Tech-Stack & wie Phaser funktioniert    |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Projekt einrichten, Dev-Container starten, mitentwickeln |

## Lizenz

Dieses Projekt ist Open Source. Details folgen.
