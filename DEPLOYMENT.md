# Docker, Vercel, and GitHub Actions

The production app is live at [https://devforge-roan.vercel.app/](https://devforge-roan.vercel.app/).

## Docker deployment

The Docker image builds the Vite app in Node.js and serves the production files with Nginx. Use Docker Compose for local setup or for a self-hosted Docker server.

Requirements: Docker Engine and Docker Compose v2.

```bash
docker compose up --build -d
```

The app is available at `http://localhost:8080`. Check container output with:

```bash
docker compose logs -f devforge
```

Stop and remove the container with:

```bash
docker compose down
```

For a host without Docker Compose, build and run the same production image directly:

```bash
docker build -t devforge:latest .
docker run -d --name devforge --restart unless-stopped -p 8080:80 devforge:latest
```

The container exposes port `80`; the commands map it to host port `8080`. Docker deployment is for Docker-capable hosts. The current Vercel URL remains live separately; Vercel does not deploy this Docker image.

## Vercel deployment

The `Verify and deploy` workflow runs `npm test`, `npm run build`, builds the Docker image, and smoke-tests the container for pull requests and pushes to `master`. A successful push to `master` is deployed to Vercel when the required secrets are present.

## Choose a deployment method

The existing Vercel deployment can use either Vercel's Git integration or GitHub Actions:

- **Vercel Git integration:** Keep automatic deployments enabled in Vercel. GitHub Actions will run verification; its Vercel deployment steps are skipped unless all three Vercel secrets are set.
- **GitHub Actions deployment:** Add the secrets below, then disable Vercel's automatic Git deployments to avoid duplicate production deployments.

## Enable GitHub Actions deployment

1. Link the existing Vercel project for this app; do not create a second project. The project should use the Vite framework.
2. In GitHub, open **Settings → Secrets and variables → Actions** and add:
   - `VERCEL_TOKEN`: a Vercel access token allowed to deploy this project.
   - `VERCEL_ORG_ID`: the Vercel team or account ID.
   - `VERCEL_PROJECT_ID`: the Vercel project ID.
3. Push or merge a change to `master`. The workflow runs verification before deploying to production. If the secrets are missing, verification still completes and deployment is skipped with a notice.

The workflow creates `.vercel/project.json` on its temporary runner from the configured secrets; `.vercel/` is git-ignored. No Vercel credentials belong in the repository.
