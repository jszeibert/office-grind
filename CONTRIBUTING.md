# Contributing

Great that you want to contribute! Here is how to set up the project locally and get started.

## Prerequisites

- [Visual Studio Code](https://code.visualstudio.com/) with the **Dev Containers** extension (`ms-vscode-remote.remote-containers`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or any other Docker-compatible runtime)
- A GitHub account to fork/clone the repo

That is all you need — Node.js, npm and all other tools are provided automatically inside the dev container.

## Project setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/jszeibert/office-grind.git
   cd office-grind
   ```

2. **Open in VS Code**

   ```bash
   code .
   ```

3. **Start the dev container**

   VS Code detects the `.devcontainer/devcontainer.json` automatically and shows a notification in the bottom-right corner:

   > _"Folder contains a Dev Container configuration file. Reopen folder to develop in a container?"_

   Click **"Reopen in Container"** (or open the Command Palette with `Ctrl+Shift+P` → _Dev Containers: Reopen in Container_).

   The container is based on a Node 22 / TypeScript image. On first launch `npm install` runs automatically.

4. **Done!** You are now inside the container and ready to go.

## Start the dev server

```bash
npm run dev
```

This starts the Vite dev server on **port 5173**. VS Code automatically forwards the port and opens the game in your browser.

The dev server supports Hot Module Replacement (HMR) — code changes are reflected in the browser instantly without a manual reload.

## Available commands

| Command             | Description                                     |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Start the Vite dev server (port 5173)           |
| `npm run build`     | TypeScript check + production build to `dist/`  |
| `npm run typecheck` | TypeScript type-checking only (no build output) |
| `npm run preview`   | Preview the built version locally               |

## Workflow

- Development happens on feature branches.
- Pull requests against `main` automatically trigger the **Build Game** check (TypeScript + Vite build).
- Merges to `main` trigger the **Publish Game** workflow which deploys the game to GitHub Pages.
