# Office Grind 💼

Ein browserbasiertes Match-3-Puzzlespiel, das den Büroalltag eines Angestellten erzählt. Du steuerst einen Büroangestellten durch ein Kachelgitter und verbindest gleichfarbige Aufgaben zu Ketten, um Energie (HP) zu verwalten und letztendlich den wohlverdienten Urlaub zu erreichen.

Die Narrative folgt dem Werdegang im Unternehmen: Du fängst als Praktikant an, überlebst die Probezeit, wirst Junior, dann Senior – und zwischendurch gönnst du dir immer mal einen Urlaub.

---

## Tech-Stack

| Technologie                    | Version | Zweck                      |
| ------------------------------ | ------- | -------------------------- |
| [Phaser 3](https://phaser.io/) | ^3.88   | Game-Engine (Canvas/WebGL) |
| TypeScript                     | ^5.7    | Sprache                    |
| Vite                           | ^6.2    | Build & Dev-Server         |

---

## Assets

### Charakter-Sprites

Der Held wird als animierter Sprite dargestellt (kein programmatisch gezeichnetes Wesen). Die Spritesheets liegen unter `resources/character-sprites/`:

| Datei             | Beschreibung             |
| ----------------- | ------------------------ |
| `IdleSheet.png`   | Stehe-Animation (idle)   |
| `RunSheet.png`    | Lauf-Animation (walking) |
| `StrafeSheet.png` | Seitlich-Lauf-Animation  |

### Tile-Spritesheet

Alle Tile-Texturen werden **einmalig als PNG-Spritesheet generiert** (z.B. mit einem Offline-Skript oder Build-Schritt) und dann im Spiel geladen – kein Live-Baking zur Laufzeit. Das Spritesheet enthält alle Tile-Typen inkl. Highlight-Varianten, Burnout, Vacation/Island und den Grindstone-Wildcard.

---

## Spielmechanik

### Das Grid

Das Spielfeld ist ein Kachelgitter dessen Größe pro Level variiert (6×6, 8×8, 10×10). Kacheln fallen nach unten, wenn darunter Lücken entstehen (Schwerkraft). Leere Zellen werden von oben mit neuen zufälligen Kacheln aufgefüllt.

Das Layout passt sich der Bildschirmgröße an:

- **Portrait (Mobile):** Statistik-Panel erscheint **unterhalb** des Grids.
- **Landscape (Desktop/Tablet):** Statistik-Panel erscheint **rechts neben** dem Grid.

### Der Held (Hero)

- Startet immer in der **unteren linken Ecke** des Grids.
- Wird als animierter **Pixel-Art-Sprite** dargestellt (Idle/Run/Strafe-Animationen).
- Nimmt immer genau **eine Zelle** ein (ist selbst keine Kachel und gibt keine Punkte).
- Bewegt sich durch Ketten: Er läuft Schritt für Schritt jede Zelle der Kette ab.

### Tile-Typen

Das System ist erweiterbar. Die aktiven Tile-Typen pro Level werden in der Level-Konfiguration festgelegt. Aktuell gibt es folgende Basis-Typen:

| Typ            | Farbe    | Effekt          |
| -------------- | -------- | --------------- |
| 📧 Emails      | Hellblau | `-1 HP` (drain) |
| 👥 Meeting     | Hellrot  | `-1 HP` (drain) |
| ☕ Coffee      | Hellgrün | `+1 HP` (heal)  |
| 💬 Socialising | Lila     | `+1 HP` (heal)  |
| 📁 Filing      | Orange   | `-1 HP` (drain) |
| 🚽 Bathroom    | Pink     | `+1 HP` (heal)  |

Zusätzlich gibt es zwei Sonder-Tiles, die nicht gezielt gespawnt werden, sondern durch Events erscheinen:

| Sonder-Tile        | Beschreibung                                     |
| ------------------ | ------------------------------------------------ |
| 🔥 Burnout (Enemy) | Gegner; erscheint zu Level-Beginn auf dem Grid an einer zufälligen Position |
| 🏝️ Vacation Island | Level-Ziel; spawnt nachdem alle Burnouts besiegt wurden |
| 🍪 Cookie      | Wildcard; spawnt nach einer Kette ≥ 10 Tiles an einer zufälligen Position    |

### Ketten bauen (Chain)

1. **Starten:** Klicke/tippe auf eine Kachel, die **direkt neben dem Held** liegt (8 Richtungen inkl. diagonal). Der Held selbst ist Ausgangspunkt der Kette, wird aber nicht mitgezählt (keine Punkte, keine HP-Änderung für die Hero-Zelle).
2. **Verlängern:** Ziehe über benachbarte gleichartige Kacheln. Eine Kette besteht immer aus **genau einem Tile-Typ**. Wildcard-Kacheln (🍪 Cookie) können in jede Kette eingebettet werden und erlauben einen Wechsel auf einen anderen Tile-Typ.
3. **Rückgängig:** Bewege die Maus zurück auf die vorletzte Kachel in der Kette → letzter Schritt wird entfernt (Undo).
4. **Abschließen:** Maustaste/Finger loslassen → Held läuft animiert die Kette entlang, jede Kachel wird eingesammelt.

**Minimum-Kettenlänge:** Kein Minimum – auch eine Kette der Länge 1 ist gültig.

### Schwerkraft & Nachfüllung

Nach jeder Kette:

1. Leere Zellen sinken nach unten (Tiles fallen, animation).
2. Von oben fallen neue zufällige Kacheln nach.
3. Der Held-Position wird beim Fallen übersprungen (Held bleibt stabil an seiner Zelle).

### Scoring

```
Punkte pro Kette = Kettenlänge² × 10
```

Beispiele: 3er-Kette = 90 Punkte | 5er-Kette = 250 Punkte | 10er-Kette = 1000 Punkte.

### Snack Break (Wildcard-Kachel 🍪)

Wenn eine Kette **≥ 10 Kacheln** lang ist, erscheint am Ende der Kette eine **Grindstone-Kachel** (Cookie). Diese Kachel:

- Wirkt als **Wildcard**: Sie kann in jede Kette einbezogen werden, unabhängig vom Kacheltyp.
- Gibt beim Einsammeln `+5 HP`.

### Tile-Spawn-Gewichtung

Die Spawn-Wahrscheinlichkeiten sind **dynamisch** und passen sich dem Spielverlauf an. Jedes Level definiert eine Basis-Gewichtung sowie welche Tile-Typen überhaupt spawnen dürfen:

- Basisgewichte (Level-abhängig konfigurierbar)
- Je mehr Meetings erledigt → desto mehr Coffee & Filing spawnt
- Je mehr Coffee getrunken → desto mehr Bathroom spawnt

### Burnout-Gegner 🔥

- Tauchen zu **Beginn eines Levels** auf normalen Kachel-Feldern auf (Anzahl je nach Level).
- Sehen aus wie eine normale Kachel (passender Farbtyp), haben aber einen sichtbaren **HP-Balken**.
- Können **nicht** als erstes Element einer Kette gewählt werden (kein direkter Angriff).
- Werden beschädigt, wenn sie **am Ende einer Kette** eingeschlossen sind (Farbtyp muss zur Kette passen): `Schaden = Kettenlänge`.
- Wenn ein Burnout besiegt wird → Held wird **vollständig geheilt**.
- Statisch – Burnouts bewegen sich nicht und greifen nicht aktiv an.

### Die Vacation Island (Level-Ziel) 🏝️

- Spawnt auf dem Spielfeld, **nachdem alle Burnouts im Level besiegt wurden**.
- Hat eigene HP (level-konfigurierbar).
- Wird durch Einschließen am Ende einer Kette beschädigt: `Schaden = Kettenlänge`.
- Die Insel passt ihren Farbtyp an die aktuelle Kette an.
- Wenn die Insel auf 0 HP sinkt → **Level Complete** + Story-Beat + Score-Auswertung.

---

## Level-Progression & Narrative

Das Spiel hat 3 Level, gefolgt von einem Score-Screen. Jedes Level repräsentiert eine Karrierestufe im Unternehmen.

### Level 1 – Internship (Praktikum)

> _"Du fängst an. Erstmal überleben."_

- **Grid:** 6×6
- **Tile-Typen:** Emails, Coffee, Filing, Bathroom _(kein Meeting, kein Socialising)_
- **Burnouts:** 1
- **Narrative nach Abschluss:** Probezeit bestanden – du bist jetzt offiziell Junior. Aber erstmal: Urlaub!

### Level 2 – Junior

> _"Endlich alle Tiles auf dem Tisch."_

- **Grid:** 8×8
- **Tile-Typen:** Alle 6 Typen
- **Burnouts:** 1
- **Narrative nach Abschluss:** Du hast dich bewiesen. Senior-Beförderung steht an.

### Level 3 – Senior

> _"Verantwortung kommt mit neuen Aufgaben und viel mehr Meetings."_

- **Grid:** 10×10
- **Tile-Typen:** Alle 6 Typen; Meetings mit erhöhter Spawn-Wahrscheinlichkeit
- **Burnouts:** 2 _(beide müssen besiegt werden, bevor die Insel spawnt)_
- **Narrative nach Abschluss:** Du hast es geschafft. Score-Screen.

### End – Score Screen

Zusammenfassung: Gesamtpunkte, geclusterte Statistiken pro Tile-Typ.

---

## Game-Loop

```
Level beginnt (Story-Beat / Intro-Text)
   ↓
Grid wird befüllt, Burnout-Gegner spawnen
   ↓
Spieler baut Ketten (Held läuft animiert mit)
   ↙                    ↘
HP sinkt              HP steigt
(drain tiles)         (heal tiles + Burnout-Sieg)
   ↓
Alle Burnouts besiegt
   ↓
Vacation Island spawnt auf dem Spielfeld
   ↓
Insel in Ketten einschließen → HP auf 0 bringen
   ↓
Level Complete → Story-Beat → nächstes Level
   ↓                              ↓
(bei HP = 0 → Game Over)    (Level 3 → Score Screen)
```


