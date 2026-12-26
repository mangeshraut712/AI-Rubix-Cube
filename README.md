# Cubey · Cube Practice and Solver

<p align="center">
  <strong>Two Rubik's Cube products in one monorepo: a realtime Gemini tutor and a deterministic 2x2 solver lab.</strong>
</p>

<p align="center">
  <a href="https://mangeshraut712.github.io/ai-rubiks-cube/">Live demo</a>
  ·
  <a href="https://react.dev">React 19</a>
  ·
  <a href="https://vite.dev">Vite 7</a>
  ·
  <a href="https://tailwindcss.com">Tailwind CSS 4</a>
  ·
  <a href="https://pages.github.com">GitHub Pages</a>
  ·
  <a href="https://cloud.google.com/run">Google Cloud Run</a>
  ·
  <a href="https://ai.google.dev">Google GenAI SDK</a>
</p>

<p align="center">
  <a href="#screenshots">Screenshots</a>
  ·
  <a href="#products">Products</a>
  ·
  <a href="#stack">Stack</a>
  ·
  <a href="#architecture">Architecture</a>
  ·
  <a href="#repository-layout">Repository Layout</a>
  ·
  <a href="#local-development">Local Development</a>
  ·
  <a href="#deployment">Deployment</a>
</p>

Try a scramble and reset it before comparing solver moves. Offline practice works independently of the live coaching service.

[Practice interface](frontend/src) · [2×2 solver](frontend/public/legacy-2x2-solver) · [Browser tests](tests/tester-army)

## Overview

AI Rubik's Tutor is a GitHub-first monorepo with two related applications:

- **Part 1: Gemini Live Tutor**
  A realtime 3x3 coaching interface built around webcam frames, microphone streaming, live tutor responses, move guidance, challenge mode, and multiplayer signaling.
- **Part 2: Cubey Core 2x2 Lab**
  A deterministic 2x2 cube lab built around shared cube-state logic, manual controls, and exact BFS, A*, and IDA* playback.

The repo is organized so both products share one deployment model, one visual language, and one codebase story, while still being easy to work on separately.

## Screenshots

Framed captures of the live app (current UI).

<div align="center">

<img src="docs/screenshots/01-home.webp" alt="Overview home with Cubey 3x3 cube stage" width="720" />

<img src="docs/screenshots/02-live.webp" alt="Gemini live tutor coaching stage" width="720" />

<img src="docs/screenshots/03-solver.webp" alt="Cubey Core 2x2 lab with BFS playback" width="720" />

<img src="docs/screenshots/04-multiplayer.webp" alt="Multiplayer lab host and join room" width="720" />

</div>

## Products

| Part | Product            | Purpose                                                                        | Main routes                                           | Primary code                         |
| ---- | ------------------ | ------------------------------------------------------------------------------ | ----------------------------------------------------- | ------------------------------------ |
| 1    | Gemini Live Tutor  | Realtime AI tutoring for a physical or virtual 3x3 cube using voice and vision | `/`, `/part-1`, `/part-1/live`, `/part-1/multiplayer` | `frontend/src/`, `backend/src/`      |
| 2    | Cubey Core 2x2 Lab | Deterministic 2x2 solving, playback, and algorithm inspection                  | `/part-2`, `/legacy-2x2-solver/index.html`            | `frontend/public/legacy-2x2-solver/` |

### Part 1: Gemini Live Tutor

What it does:

- streams webcam frames and mic input to the live tutoring session
- keeps tutor responses on the same stage as the cube
- supports hints, auto-solve, challenge mode, and multiplayer
- exposes runtime health and connection metadata to the frontend

Ask Cubey accepts questions up to 1,200 characters after trimming surrounding whitespace. Sending a suggested question leaves your draft in the field. If the connection closes before you send, retry the draft after reconnecting.

Keyboard controls in the Part 1 workspace:

- `U D L R F B` turn that face. Hold `Shift` for a counterclockwise turn, or press `2` and then the face key for a double turn.
- `Shift+T` toggles the theme, so `Shift+D` stays available as the down-face counterclockwise turn.
- `Space` starts or ends a session when focus is not inside a control or dialog.

Main files:

- [frontend/src/App.jsx](frontend/src/App.jsx)
- [frontend/src/components/LiveSession.jsx](frontend/src/components/LiveSession.jsx)
- [frontend/src/components/TutorOverlay.jsx](frontend/src/components/TutorOverlay.jsx)
- [frontend/src/hooks/useMultiplayer.js](frontend/src/hooks/useMultiplayer.js)
- [backend/src/server.js](backend/src/server.js)
- [backend/src/geminiLiveClient.js](backend/src/geminiLiveClient.js)

### Part 2: Cubey Core 2x2 Lab

What it does:

- exposes the 2x2 cube engine directly
- allows manual moves, scramble/reset, and exact solution playback
- keeps the solving logic inspectable outside the live tutor
- ships as a static entry under the same frontend/public surface

Main files:

- [frontend/public/legacy-2x2-solver/index.html](frontend/public/legacy-2x2-solver/index.html)
- [frontend/public/legacy-2x2-solver/app.js](frontend/public/legacy-2x2-solver/app.js)
- [frontend/public/legacy-2x2-solver/cube-core.js](frontend/public/legacy-2x2-solver/cube-core.js)
- [frontend/public/legacy-2x2-solver/solver.js](frontend/public/legacy-2x2-solver/solver.js)
- [frontend/public/legacy-2x2-solver/a-star-solver.js](frontend/public/legacy-2x2-solver/a-star-solver.js)
- [frontend/public/legacy-2x2-solver/cube-engine.js](frontend/public/legacy-2x2-solver/cube-engine.js)

## Stack

| Layer                    | Current stack                                                    |
| ------------------------ | ---------------------------------------------------------------- |
| Frontend app shell       | React 19, React Router 7, Vite 7                                 |
| Styling and motion       | Tailwind CSS 4, Framer Motion 12                                 |
| 3D rendering             | Three.js 0.183                                                   |
| State                    | Zustand 5 with persisted UI/session state                        |
| Frontend tests           | Vitest 4                                                         |
| Backend runtime          | Node.js 22, Express 5                                            |
| Realtime transport       | `ws` websockets, WebRTC signaling                                |
| Validation and hardening | Zod 4, Helmet, compression, express-rate-limit                   |
| Gemini integration       | `@google/genai`                                                  |
| Hosting                  | Frontend on GitHub Pages (free); live tutor backend on Google Cloud Run |

### 🧠 Reasoning Engine (NEW)

The backend now includes a **reasoning engine** that wraps the Gemini API with structured reasoning prompts. It demonstrates 2026 LLM reasoning patterns applied to Rubik's Cube solving:

| Pattern                   | Endpoint                                | What It Does                                                          |
| ------------------------- | --------------------------------------- | --------------------------------------------------------------------- |
| **Chain-of-Thought**      | `POST /api/reasoning/chain-of-thought`  | Step-by-step decomposition — observe, sub-goal, reason, move, verify  |
| **Tree-of-Thought**       | `POST /api/reasoning/tree-of-thought`   | Explores CFOP/Roux/ZZ strategies in parallel, selects optimal         |
| **Self-Verification**     | `POST /api/reasoning/self-verify`       | Validates proposed moves against cube state and sub-goals             |
| **Algorithm Explanation** | `POST /api/reasoning/explain-algorithm` | Deep causal explanation — commutator analysis, recognition, mnemonics |
| **Guided Solve**          | `POST /api/reasoning/guided-solve`      | Full explained solve with reasoning at every step                     |

**Example — Chain-of-Thought:**

```bash
curl -X POST http://localhost:8080/api/reasoning/chain-of-thought \
  -H "Content-Type: application/json" \
  -d '{
    "cubeState": "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB",
    "method": "CFOP"
  }'
```

**How it works:**

1. The engine wraps user input in structured reasoning prompts
2. The LLM must show work at each step (observe → reason → act → verify)
3. Self-verification catches invalid moves before execution
4. Tree-of-Thought explores multiple strategies before committing

Files:

- [backend/src/reasoning/reasoningEngine.js](backend/src/reasoning/reasoningEngine.js)
- [backend/src/reasoning/prompts.js](backend/src/reasoning/prompts.js)
- [backend/src/routes/reasoningRoutes.js](backend/src/routes/reasoningRoutes.js)

Source of truth:

- [frontend/package.json](frontend/package.json)
- [backend/package.json](backend/package.json)

## Runtime Surface

The backend publishes its runtime contract from [backend/src/runtimeInfo.js](backend/src/runtimeInfo.js).

### HTTP

| Method | Path           | Purpose                                 |
| ------ | -------------- | --------------------------------------- |
| `GET`  | `/health`      | basic service health                    |
| `GET`  | `/api/health`  | structured health payload               |
| `GET`  | `/api/runtime` | runtime metadata for frontend discovery |

### WebSocket

| Path           | Purpose                             |
| -------------- | ----------------------------------- |
| `/ws`          | Part 1 live tutor session transport |
| `/multiplayer` | multiplayer signaling transport     |

### App Routing

Frontend routing is defined in [frontend/src/router.jsx](frontend/src/router.jsx).

| Route                 | Behavior                          |
| --------------------- | --------------------------------- |
| `/`                   | overview / landing workspace      |
| `/part-1`             | Part 1 entry                      |
| `/part-1/live`        | live tutor workspace              |
| `/part-1/multiplayer` | multiplayer workspace             |
| `/live`               | redirect to `/part-1/live`        |
| `/labs/multiplayer`   | redirect to `/part-1/multiplayer` |
| `/part-2`             | redirect to the static 2x2 app    |
| `/classic`            | redirect shortcut                 |

## Architecture

```mermaid
flowchart LR
  A[Browser] --> B[React App Shell]
  B --> C[Part 1 Gemini Live Tutor]
  B --> D[Part 2 Cubey Core 2x2 Lab]
  C <-->|ws| E[Express Backend]
  C <-->|multiplayer| F[Signaling Transport]
  E --> G[Google GenAI SDK]
  E --> H[Cube State Manager]
  E --> I[Runtime APIs]
  J[Google Cloud Run] --> E
  J --> B
```

## Repository Layout

```text
.
├── backend/
│   ├── src/
│   ├── package.json
│   └── eslint.config.js
├── frontend/
│   ├── public/
│   │   └── legacy-2x2-solver/
│   ├── src/
│   ├── package.json
│   ├── vite.config.js
│   └── vitest.config.js
├── scripts/
│   ├── start-core.sh
│   └── start-gemini.sh
├── .github/workflows/
│   ├── ci.yml
│   └── github-pages.yml
├── .env.example
├── Dockerfile
├── cloudbuild.yaml
├── deploy.sh
└── README.md
```

Key notes:

- `frontend/public/legacy-2x2-solver/` is intentionally kept as a static app because Part 2 is shipped alongside the routed React shell
- generated directories like `frontend/dist`, `frontend/dev-dist`, `backend/cache`, and `node_modules/` are local build artifacts, not source

## Local Development

### Install dependencies

```bash
# Clang 15+ rejects kociemba's strnlen call unless the POSIX prototype is visible.
export CFLAGS="-D_POSIX_C_SOURCE=200809L"
export CXXFLAGS="-D_POSIX_C_SOURCE=200809L"
npm ci --prefix backend
npm ci --prefix frontend
```

### Create local environment

```bash
cp .env.example .env
```

Minimum useful values:

```bash
PORT=8080
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_LIVE_MODEL=gemini-live-2.5-flash-preview
GEMINI_FALLBACK_MODEL=gemini-2.5-flash
DEMO_MODE=false
VITE_BACKEND_ORIGIN=http://localhost:8080
```

Optional values:

```bash
CORS_ORIGIN=https://*.run.app,https://mangeshraut712.github.io,https://*.github.io,http://localhost:5173,http://127.0.0.1:5173
VITE_WS_URL=ws://localhost:8080/ws
VITE_SIGNALING_SERVER=ws://localhost:8080
VITE_ICE_SERVERS_JSON=[{"urls":"stun:stun.l.google.com:19302"}]
VITE_PUBLIC_BACKEND_ORIGIN=https://gemini-rubiks-tutor-vnc62azkwq-uc.a.run.app
ALLOW_INSECURE_CORS=false
ENABLE_FRONTEND_REDIRECT=false
```

Environment template:

- [.env.example](.env.example)

### Run Part 1

```bash
./scripts/start-gemini.sh
```

This starts:

- backend on `http://localhost:8080`
- frontend on `http://localhost:5173`

Useful URLs:

- `http://localhost:5173/`
- `http://localhost:5173/part-1/live`
- `http://localhost:5173/part-1/multiplayer`

### Run Part 2

```bash
./scripts/start-core.sh
```

Useful URL:

- `http://localhost:5173/part-2`

## Validation

### Frontend

```bash
cd frontend
npm run lint
npm run test -- --run
npm run build
```

### Backend

```bash
cd backend
npm run lint
npm run test -- --run
```

### CI

GitHub Actions runs:

- backend lint
- backend tests
- frontend lint
- frontend tests
- frontend build
- GitHub Pages production build (`base` `/ai-rubiks-cube/`)

Workflows:

- [.github/workflows/ci.yml](.github/workflows/ci.yml)
- [.github/workflows/github-pages.yml](.github/workflows/github-pages.yml)

## Deployment

The public **frontend** is a static Vite app hosted on **GitHub Pages** (free). The **backend** is not part of Pages: live tutoring, websockets, and reasoning APIs stay on Google Cloud Run (or `localhost` during development).

### Frontend — GitHub Pages (free)

Public app:

- `https://mangeshraut712.github.io/ai-rubiks-cube/`

The paused Vercel host (`https://ai-rubiks-cube.vercel.app`) is no longer used. This repo includes a `vercel.json` that turns off Vercel Git deployments. If GitHub still shows a red **Vercel** check (“Account is blocked”), disconnect the project in the Vercel dashboard (Settings → Git → Disconnect) so the blocked account stops posting commit statuses.

How it deploys:

1. [`.github/workflows/github-pages.yml`](.github/workflows/github-pages.yml) builds `frontend/` with Vite `base` `/ai-rubiks-cube/`
2. `frontend/dist` is uploaded as a Pages artifact
3. GitHub Pages serves it at the project URL above

Repo Settings → Pages should use **GitHub Actions** as the source. The first deploy from `main` creates the `github-pages` environment.

Local production-base check:

```bash
cd frontend
npm ci
npm run build:pages
npm run preview:pages
```

Then open `http://localhost:4173/ai-rubiks-cube/`.

### Backend — Cloud Run (separate, not GitHub Pages)

Live Gemini tutoring needs the Express backend, API keys, and websockets. GitHub Pages cannot host that. The static frontend talks to the hosted backend:

- `https://gemini-rubiks-tutor-vnc62azkwq-uc.a.run.app/`

Useful backend URLs:

- health: `https://gemini-rubiks-tutor-vnc62azkwq-uc.a.run.app/health`
- runtime: `https://gemini-rubiks-tutor-vnc62azkwq-uc.a.run.app/api/runtime`

If Cloud Run is unavailable, the GitHub Pages UI still loads; Part 1 live features stay offline.

### Manual Cloud Run deploy (backend + optional bundled frontend)

```bash
./deploy.sh YOUR_GCP_PROJECT_ID
```

What `deploy.sh` does:

1. configures the target GCP project
2. enables required Google Cloud APIs
3. ensures Artifact Registry and Secret Manager are ready
4. builds the container image
5. deploys the service to Cloud Run
6. smoke-tests health, runtime, and the Part 2 entry page

Deployment sources:

- [deploy.sh](deploy.sh)
- [cloudbuild.yaml](cloudbuild.yaml)
- [Dockerfile](Dockerfile)

### Cloud Build

```bash
gcloud builds submit --config cloudbuild.yaml .
```

## Public Deployment

Current public frontend (GitHub Pages, free):

- `https://mangeshraut712.github.io/ai-rubiks-cube/`

README product shots in `docs/screenshots/` are framed Mac 1440×900 WebP exports of the current UI.

Author:

- Mangesh Raut \<mbr63@drexel.edu\>

Current public backend (Cloud Run, not Pages):

- `https://gemini-rubiks-tutor-vnc62azkwq-uc.a.run.app/`

Useful URLs:

- app root: `https://mangeshraut712.github.io/ai-rubiks-cube/`
- Part 1 live: `https://mangeshraut712.github.io/ai-rubiks-cube/part-1/live`
- Part 2: `https://mangeshraut712.github.io/ai-rubiks-cube/part-2`
- backend health: `https://gemini-rubiks-tutor-vnc62azkwq-uc.a.run.app/health`
- backend runtime: `https://gemini-rubiks-tutor-vnc62azkwq-uc.a.run.app/api/runtime`

Latest verified Cloud Run revision:

- `gemini-rubiks-tutor-00011-mn2`

## Notes

- Part 1 is the multimodal agent product.
- Part 2 is the deterministic cube-core product.
- They live together because they share product language, deployment infrastructure, and problem space, even though their interaction models are different.
- This README is written to explain the repository accurately as a GitHub project, not as a one-off demo page.

---

<!-- codex:project-diagram:start -->

## Project Diagram

```mermaid
flowchart LR
    A["Browser"] --> B["Frontend"]
    B --> C["Backend / API"]
    C --> D["Data / Services"]
    B -. feedback .-> A
```

_Main application path from user interface through backend services._

<!-- codex:project-diagram:end -->

## License

Mangesh Raut’s original source code in this repository is available under the [MIT License](LICENSE).

The license excludes personal content, photos, resumes, branding, logos, datasets and third-party assets. Third-party code and dependencies retain their own licenses. Permission to reuse the code does not grant permission to use anyone’s identity or imply endorsement.

## Local 2×2 solver checks

From the repository root run `npm ci`, `npx playwright install chromium`, `npm run build`, then `npm run test:tester-army`. This builds an isolated copy of the 2×2 lab for local checks. The production 3×3 app and Pages build remain in `frontend/`. See [the local suite](docs/TESTER_ARMY.md) for coverage. Part 1 and Part 2 contain the original Python exercises used by those checks.

[Repository guide](REPOSITORY_GUIDE.md) · [Contributing](CONTRIBUTING.md) · [Agent instructions](AGENTS.md)
