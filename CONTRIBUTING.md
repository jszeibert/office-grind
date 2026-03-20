# Contributing

Schön, dass du mitentwickeln willst! Hier steht, wie du das Projekt lokal einrichtest und loslegen kannst.

## Voraussetzungen

- [Visual Studio Code](https://code.visualstudio.com/) mit der Extension **Dev Containers** (`ms-vscode-remote.remote-containers`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (oder eine andere Docker-kompatible Runtime)
- Ein GitHub-Account, um das Repo zu forken/klonen

Mehr brauchst du nicht — Node.js, npm und alle Tools werden automatisch im Dev-Container bereitgestellt.

## Projekt einrichten

1. **Repository klonen**

   ```bash
   git clone https://github.com/jszeibert/office-grind.git
   cd office-grind
   ```

2. **In VS Code öffnen**

   ```bash
   code .
   ```

3. **Dev-Container starten**

   VS Code erkennt die `.devcontainer/devcontainer.json` automatisch und zeigt unten rechts eine Benachrichtigung:

   > _"Folder contains a Dev Container configuration file. Reopen folder to develop in a container?"_

   Klicke auf **„Reopen in Container"** (oder öffne die Command Palette mit `Ctrl+Shift+P` → _Dev Containers: Reopen in Container_).

   Der Container basiert auf einem Node 22 / TypeScript Image. Beim ersten Start wird automatisch `npm install` ausgeführt.

4. **Fertig!** Du bist jetzt im Container und kannst sofort loslegen.

## Entwicklungsserver starten

```bash
npm run dev
```

Das startet den Vite Dev-Server auf **Port 5173**. VS Code leitet den Port automatisch weiter und öffnet das Spiel im Browser.

Der Dev-Server unterstützt Hot Module Replacement (HMR) — Änderungen am Code werden sofort im Browser sichtbar, ohne manuelles Neuladen.

## Weitere Befehle

| Befehl              | Beschreibung                                     |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Vite Dev-Server starten (Port 5173)              |
| `npm run build`     | TypeScript-Check + Production-Build nach `dist/` |
| `npm run typecheck` | Nur TypeScript-Typprüfung (ohne Build)           |
| `npm run preview`   | Gebaute Version lokal anschauen                  |

## Workflow

- Entwicklung findet auf Feature-Branches statt.
- Pull Requests gegen `main` lösen automatisch den **Build Game**-Check aus (TypeScript + Vite Build).
- Merges auf `main` triggern den **Publish Game**-Workflow, der das Spiel auf GitHub Pages deployed.
