# Site host component

## Purpose and facilities
A shop is one Next.js application that has to run somewhere: on the owner's own machine, or on a hosting provider. This component holds what depends on that choice. `securityHeaders` and `nextConfig` give every page the source's security headers (HSTS only over https) and drop the X-Powered-By header; `checkEnvironment` stops a deployment that lacks a required variable; `deploySteps` lists, for the chosen provider, the commands from installing to the health check, never with a secret value in them; `providerNotes` states what the provider costs and limits and what happens at the limits, from the provider's own pages; `health` answers the shop's `/api/health` route. Its suitability profiles are the recipe's hosting choices: `own-hardware`, `netlify-free`, `netlify-personal` and `vercel-pro`.

Facilities: `site-host` (Security headers and next.config, a check of the environment before deploying, deployment steps and cost notes for own hardware, Netlify Free, Netlify Personal and Vercel Pro, and the health route's answer).

## User inputs
`provider` is written by the recipe's hosting job from the selected suitability profile (`own-hardware`, `netlify-free`, `netlify-personal` or `vercel-pro`). `siteAddress` is the shop's public address (https://studio.example.com; `http://localhost:3000` for a trial). `accountReference` is the provider's team slug (`none` for a personal account or own hardware). `port` is the port `next start` listens on, on the owner's machine.

- `provider` (string, slug; optional; default `own-hardware`)
- `siteAddress` (string, address; optional; default `http://localhost:3000`)
- `accountReference` (string, slug; optional; default `none`)
- `port` (integer; optional; default `3000`)

## Artefacts and dependencies
`component.json` maps every `implementation/` source into `components/site-host/`:

- `implementation/server/host.ts` -> `components/site-host/server/host.ts`
- `implementation/server/index.ts` -> `components/site-host/server/index.ts`
- `implementation/server/providers.ts` -> `components/site-host/server/providers.ts`
- `implementation/server/settings.ts` -> `components/site-host/server/settings.ts`

Dependencies: none.
`tools.lock.json` pins verification tools: node 26.5. Licence: `Apache-2.0` (`LICENCE`, `NOTICE`).

## Provided interfaces
- `interfaces/site-host.json` defines `site-host` (com.clodhub/site-host) version 1.0.0.

## Required interfaces
None.

## Integration
`next.config.mjs` exports `nextConfig({ ...the application's own config })`; `app/api/health/route.ts` exports `GET = () => health()`. Other components take `installedSettings().siteAddress` as the site's address (site-metadata's canonical links, reservations' links in emails). Before a deployment the agent runs `checkEnvironment` with the application's declared variables and stops on any missing, then runs `deploySteps(provider, { variables })` in order and shows `providerNotes(provider)` to the owner. Server only.

## Visual definition and connected examples
`visual/definition.json` maps its ports to the provided and required interfaces. `visual/examples/connected.json` connects the component to an illustrative application consumer. Both image formats and a text description are retained under `visual/output/`.

## Infrastructure
Own hardware: a machine that stays on, Node 26, a fixed address or dynamic DNS name and Caddy (or another TLS proxy) for https; nothing is charged by a provider. Netlify Free: an account, no charge, 300 credits a month with a hard limit. Netlify Personal: $9 a month, 1,000 credits. Vercel Pro: $20 a month per developer seat with $20 of usage credit, then usage on demand. On Netlify and Vercel the functions keep no memory or disk between requests, so the records slot takes mongodb-records there. Prices and limits as read on 2026-11-26 (sources in `suitability.json` and `providerNotes`).

## Verification
`tests/web.test.ts` checks the settings template and its forms, the source's security headers with HSTS only over https, the merged next.config, the environment check, the steps for own hardware (with and without https), Netlify (a custom domain and a netlify.app one) and Vercel (with variables and without), that the providers equal the suitability profiles and have sourced notes, the health response and the example plan. The class suite (`classes/site-host-class/check.mjs`) checks the shared contract for every provider an implementation offers, including that no command carries a secret from the environment.

- `node --test tests/web.test.ts` (web, required-local; tools: node 26.5)

## Scenarios and presentation
A therapist runs her shop on a small home server: `next build`, `next start` on port 3000 and Caddy in front for https://studio.example.com. A florist with little traffic starts on Netlify Free and moves to Netlify Personal when a month's credits run short. A busy salon with several staff on the dashboard runs on Vercel Pro.

## Updates and removal
Patch updates replace the files only; nothing is stored. A move to another provider is a new hosting selection: the steps of the new provider are run and the old project is removed by hand. Removing the component removes the headers and the health answer; the application then needs its own.
