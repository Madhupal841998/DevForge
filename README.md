# DevForge

DevForge is a browser-based learning platform for coding interview practice, SQL, high-level design (HLD), and low-level design (LLD).

[Open the live app](https://devforge-roan.vercel.app/) · [Deployment instructions](DEPLOYMENT.md)

## Screenshots

### Dashboard

| Desktop | Mobile |
| --- | --- |
| <img src="screenshots/dashboard-desktop.png" alt="DevForge dashboard on desktop" width="720"> | <img src="screenshots/dashboard-mobile.png" alt="DevForge dashboard on a mobile viewport" width="240"> |

### Coding

| Challenge list | Challenge details | Code editor |
| --- | --- | --- |
| <img src="screenshots/coding-challenges.png" alt="Coding challenge list with difficulty labels" width="280"> | <img src="screenshots/coding-challenge.png" alt="Two Sum challenge description and examples" width="280"> | <img src="screenshots/coding-editor.png" alt="JavaScript editor and test controls" width="280"> |

### MySQL practice

<img src="screenshots/mysql-playground.png" alt="SQL playground with sample tables, query editor, and local-data notice" width="520">

### System design

| High-level design | Low-level design |
| --- | --- |
| <img src="screenshots/hld-topic.png" alt="HLD topic with the system-design interview framework" width="360"> | <img src="screenshots/lld-topic.png" alt="LLD topic with an OOP class diagram and interactive example" width="360"> |

## Learning paths

- **Coding:** Browse daily challenges by topic and difficulty, write and run solutions, review test feedback, and track completions.
- **MySQL:** Follow structured database lessons and practice with the SQL playground and query challenges.
- **HLD:** Study system-design topics, architecture examples, and assessments.
- **LLD:** Learn object-oriented design and patterns with practical examples, recall activities, and quizzes.
- **React / Angular:** Study framework-specific interview topics, common traps, and out-loud practice prompts.
- **AWS / Node Advanced:** Review honest cloud and production-Node depth, trade-offs, and incident scenarios.
- **DevOps:** Practice Linux, containers, CI/CD, deployment safety, observability, and recovery.
- **System design casework:** Work through three HLD and four LLD cases with capacity estimates, architecture/state diagrams, APIs, models, code, failure modes, tests, decision walkthroughs, alternatives, and senior follow-ups. Assessments include a written design challenge.
- **Coding walkthroughs:** Follow a guided contract → examples → approach → complexity and edge-case sequence alongside executable challenge tests.
- **Mock:** Open timed interview practice directly from the main navigation.
- **Cheat sheets and labs:** Use one-page memory guides, diagrams, and concrete code examples for every topic in React, Angular, AWS, DevOps, and Node Advanced.
- **Deep study:** Expand topic lessons for execution mechanics, approach comparisons, worked examples, and answered follow-up questions. Focused senior guides cover React effects/memoization/hydration, Angular Subjects/CVA/change detection/RxJS flattening, VPC routing/IAM/tracing, DevOps canaries, Node scheduling/streams/Socket.IO scaling, and MySQL index plans/buffer-pool diagnostics.
- **Global search and deep links:** Search across roadmap, framework, and design topics; open shareable hash-based topic locations.
- **Assessments:** Write answers from memory and use transparent self-review checklists; design tracks include open-ended scenario challenges.
- **Roadmap balance:** The 99 source fragments in Caching are grouped into 13 study units without dropping their lesson text; existing links and completion records continue to resolve.
- **Progress:** Track completions, streaks, bookmarks, saved work, and learning milestones from the dashboard.

## SQL playground and data privacy

The app does not require an account or application backend. Progress, bookmarks, drafts, history, and practice databases are kept in this browser using browser storage; they do not sync between browsers or devices. Clearing this site's browser data erases them.

The SQL playground runs **SQLite in the browser** using `sql.js`. It accepts custom SQL queries against the practice database, but it is not a MySQL server: MySQL-specific syntax and behavior, including optimizer plans, may differ or be unsupported. SQL practice data stays in browser storage.

## Mock interview evaluation

The interview screen works offline with a built-in structure checklist. That fallback is explicitly labeled and is **not AI**; it does not assign a technical correctness score. Use the revealed model answer for self-review, or configure an AI evaluator for semantic feedback.

For AI evaluation, install and run [Ollama](https://ollama.com/) locally, download a model such as `llama3.2` with `ollama pull llama3.2`, then choose **Evaluation settings → Ollama** in the interview screen and use **Test connection**. The default local endpoint is `http://localhost:11434`. An OpenAI-compatible endpoint can also be configured; any API key is held in page memory only and is not saved. AI evaluation sends the question, reference answer, and submitted answer to the configured endpoint. Provider failures are shown and do not silently turn into a rubric score.

## Run locally

### Requirements

- Node.js 22
- npm (included with Node.js)

### Install and start

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

### Verify and build

```bash
npm test
npm run build
npm run preview
```

`npm run preview` serves the production build locally after `npm run build`.

## Docker setup and deployment

Docker Compose builds the production app and serves it with Nginx on port `8080`. You do not need Node.js installed on the host when using this method.

Requirements: Docker Engine and the Docker Compose v2 plugin.

```bash
docker compose up --build -d
```

Open [http://localhost:8080](http://localhost:8080). To stop the container:

```bash
docker compose down
```

To run it on another Docker host, copy or clone the project there and run the same Compose command. The container serves the built static site; it does not require an API server or environment secrets. The existing Vercel deployment remains available at [devforge-roan.vercel.app](https://devforge-roan.vercel.app/); Docker is for local use or Docker-capable hosts, not a Docker runtime on Vercel.

## Project structure

```text
.
├── .github/workflows/ci.yml  # Tests, container smoke test, and optional Vercel deployment
├── .dockerignore              # Keeps non-build files out of the image context
├── Dockerfile                # Multi-stage production container build
├── compose.yaml              # Local and self-hosted Docker deployment
├── nginx.conf                # Static hosting and SPA fallback
├── screenshots/              # Dashboard and learning-module screenshots
├── src/
│   ├── components/           # Shared React UI components
│   ├── data/                 # Learning content
│   ├── modules/              # Coding, MySQL, HLD, and LLD experiences
│   └── utils/                # SQL execution and browser-storage helpers
├── tests/                    # Automated tests
└── DEPLOYMENT.md             # Docker, Vercel, and CI/CD setup
```
