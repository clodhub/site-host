# Site host instructions

## For the agent
Select this component for the site-host slot of every web shop; the recipe's hosting job selects the profile and writes `provider`. Set `siteAddress` from the address question (a public https address for Netlify and Vercel: `deploySteps` refuses localhost there) and `accountReference` from the hosting account question (`none` when there is none). Before deploying, call `checkEnvironment` with the application's declarations and stop with the missing names; show the owner `providerNotes(provider)`; then run `deploySteps(provider, { variables })` in order, doing the steps with an empty command by hand. Never offer Vercel Hobby for a shop: Vercel's Terms of Service allow it only for personal or non-commercial use. Pair Netlify and Vercel with mongodb-records, never memory-records.

- Select package `pkg:clod/com.clodhub/site-host` version `0.2.0`.
- Settings to configure:
  - `provider` (string, slug; optional; default `own-hardware`)
  - `siteAddress` (string, address; optional; default `http://localhost:3000`)
  - `accountReference` (string, slug; optional; default `none`)
  - `port` (integer; optional; default `3000`)
- Connect the provided `site-host` (com.clodhub/site-host 1.0.0) to the application's `next.config.mjs` and `/api/health` route, and to the deployment.
- `netlify-free` and `netlify-personal` need the owner's Netlify account, `vercel-pro` a Vercel team (its slug is `accountReference`); `own-hardware` needs none. Provider sign-in tokens stay with whoever deploys, never in settings.

## For the developer
Own hardware: install Node 26 and Caddy, keep `.env.production` beside package.json out of git, and run `next start --hostname localhost` under the machine's service manager, so the shop is reached only through Caddy, which writes the client's address (the shop's limits on PIN and email code tries count by it). Netlify and Vercel: install their command line tools, sign in or set NETLIFY_AUTH_TOKEN or VERCEL_TOKEN, and point the domain's DNS at the provider. To check: `curl --fail https://<your site>/api/health` answers `{"ok":true}`, and the response headers include X-Frame-Options DENY (and Strict-Transport-Security over https).

## How to check
From the component directory:

- `node --test tests/web.test.ts` (web, required-local; tools: node 26.5)
- `python3 -m clod review <digest> --store STORE --policy POLICY --trusted --allow-network` runs the packaged checks.
