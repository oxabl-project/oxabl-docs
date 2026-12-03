# oxabl-docs

User documentation for [oxabl](https://github.com/oxabl-project/oxabl), the toolchain for
Progress ABL, and for [oxabl-cache](https://github.com/oxabl-project/oxabl-cache), its
remote compile cache. Built with [Nimbus](https://nimbus-docs.com/) and styled to match
[oxabl.org](https://oxabl.org).

This is an early version: only some of the pages are written. It is deployed at
[docs.oxabl.org](https://docs.oxabl.org).

## Run it

```bash
npm ci
npm run dev       # http://localhost:4321
npm run build     # static build in dist/
npm run lint:docs
npm run version:check   # offline: does every pinned oxabl version match src/data/cli-version.json?
npm run version:update  # set the newest oxabl release on the pages (network)
```

The pages are in `src/content/docs/`. `demo/` holds the sample projects that the
transcripts on the pages were recorded from.

## Deploy

Every push to `main` deploys (`.github/workflows/deploy.yml`); a pull request only
checks and builds. The site is the Cloudflare Worker `oxabl-docs`: it serves the
pre-built pages as static assets and runs only for the MCP server at `/mcp`. By
hand: `npm run deploy`, with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` set.

## Licence

MIT. See [LICENSE](LICENSE).

## The oxabl version on the pages

`.github/workflows/cli-version.yml` runs every night. It sets `src/data/cli-version.json` and the pinned versions on the pages to the newest `oxabl-v*` release, commits to `main`, and starts `deploy.yml` (a push made with `GITHUB_TOKEN` starts no workflow). The pinned forms are listed in `PINS` in `scripts/cli-version.mjs`. Write a new example in one of those forms, or add the form there, so it stays current.
