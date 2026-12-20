# GitHub Actions and Vercel

The production app is live at [https://devforge-roan.vercel.app/](https://devforge-roan.vercel.app/).

The `Verify and deploy` workflow runs `npm test` and `npm run build` for pull requests and pushes to `master`. A successful push to `master` is deployed to Vercel when the required secrets are present.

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
