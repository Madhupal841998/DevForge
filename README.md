# DevForge

DevForge is a browser-based learning platform for coding interview practice, SQL, high-level design (HLD), and low-level design (LLD).

[Open the live app](https://devforge-roan.vercel.app/) · [Deployment instructions](DEPLOYMENT.md)

[![CI and deployment](https://github.com/Madhupal841998/DevForge/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Madhupal841998/DevForge/actions/workflows/ci.yml)

## Screenshots

| Desktop | Mobile |
| --- | --- |
| <img src="screenshots/dashboard-desktop.png" alt="DevForge dashboard on desktop" width="720"> | <img src="screenshots/dashboard-mobile.png" alt="DevForge dashboard on a mobile viewport" width="240"> |

## Learning paths

- **Coding:** Browse daily challenges by topic and difficulty, write and run solutions, review test feedback, and track completions.
- **MySQL:** Follow structured database lessons and practice with the SQL playground and query challenges.
- **HLD:** Study system-design topics, architecture examples, and assessments.
- **LLD:** Learn object-oriented design and patterns with practical examples, recall activities, and quizzes.
- **Progress:** Track completions, streaks, bookmarks, saved work, and learning milestones from the dashboard.

## SQL playground and data privacy

The app does not require an account or application backend. Progress, bookmarks, drafts, history, and practice databases are kept in this browser using browser storage; they do not sync between browsers or devices. Clearing this site's browser data erases them.

The SQL playground runs **SQLite in the browser** using `sql.js`. It accepts custom SQL queries against the practice database, but it is not a MySQL server: MySQL-specific syntax and behavior, including optimizer plans, may differ or be unsupported. SQL practice data stays in browser storage.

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

## GitHub Actions and Vercel

The workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs tests and a production build on pull requests and pushes to `master`. A successful push to `master` can deploy to the existing Vercel project.

To let GitHub Actions deploy, add these repository secrets under **Settings → Secrets and variables → Actions**:

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

Until all three secrets are configured, verification still runs and the deployment steps are skipped. The app is already live at [devforge-roan.vercel.app](https://devforge-roan.vercel.app/). If the Vercel project is also set to deploy automatically from Git, disable that integration only when switching to GitHub Actions deployment to avoid duplicate deployments. See [DEPLOYMENT.md](DEPLOYMENT.md) for details.

## Project structure

```text
.
├── .github/workflows/ci.yml  # Tests, build, and optional Vercel deployment
├── screenshots/              # README desktop and mobile screenshots
├── src/
│   ├── components/           # Shared React UI components
│   ├── data/                 # Learning content
│   ├── modules/              # Coding, MySQL, HLD, and LLD experiences
│   └── utils/                # SQL execution and browser-storage helpers
├── tests/                    # Automated tests
├── DEPLOYMENT.md             # Vercel and GitHub Actions setup
└── devforge_design_system.md  # Design-system color reference
```

The original HTML reference pages are retained at the repository root.
