# GitHub Actions and Vercel

The `Verify and deploy` workflow runs `npm test` and `npm run build` for pull requests and pushes to `master`. A successful push to `master` is deployed to Vercel.

## One-time setup

1. Create a Vercel project for this app and select Vite as the framework. If you connect the GitHub repository during setup, disable Vercel's automatic Git deployments afterward so GitHub Actions is the sole deployer.
2. In GitHub, open **Settings → Secrets and variables → Actions** and add:
   - `VERCEL_TOKEN`: a Vercel access token allowed to deploy this project.
   - `VERCEL_ORG_ID`: the Vercel team or account ID.
   - `VERCEL_PROJECT_ID`: the Vercel project ID.
3. Push or merge a change to `master`. The workflow runs verification before production deployment. If the Vercel secrets are not configured yet, verification still completes and deployment is skipped with a notice.

The workflow creates `.vercel/project.json` on its temporary runner from the configured secrets; `.vercel/` is git-ignored. No Vercel credentials belong in the repository.
