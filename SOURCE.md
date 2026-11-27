# Source mapping

Reference revision: `219d7dc979278f850fe0efd83c5e11eee26c3217` of `george-mcintyre/totalsculpt` (the totalsculpt.com web monorepo). Paths below are relative to that repository's root.

- `implementation/server/host.ts` <-
  - the security headers on every path: `web/apps/beauty-center/next.config.mjs:6-21`. Generalised: Strict-Transport-Security only for an https address, and without `preload` (entering a domain in the browsers' preload lists is its owner's decision, not a component's); `poweredByHeader` false is added; the application's own header rules are kept and come after the security headers. Left behind: `transpilePackages` and the next-intl plugin, which are the application's.
  - the build and start commands: `web/apps/beauty-center/package.json:5-11` (`next build`, `next start`); the deployment to Vercel (one project per site, its root folder and install command): `web/README.md:53-64`. Generalised: steps for own hardware (the application's build script, which runs `next build`, then `next start` and a TLS proxy), Netlify and Vercel Pro, from the providers' documentation read on 2026-11-26 (`https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/`, `https://cli.netlify.com/commands/`, `https://docs.netlify.com/build/configure-builds/manage-dependencies/` and `https://docs.netlify.com/build/frameworks/overview/` for the Node.js version and build command, `https://vercel.com/docs/cli/deploy`, `https://vercel.com/docs/cli/link`, `https://vercel.com/docs/cli/env`, `https://caddyserver.com/docs/command-line`). Left behind: the pnpm workspace and Turborepo (`web/turbo.json:1-20`, `web/package.json:1-17`), as the shop is one Next.js project.
  - the environment the site needs: `web/.env.example:1-21` (DESIGN names `web/apps/beauty-center/.env.example`; the file is at the monorepo's root). Generalised: `checkEnvironment` checks the application's declared variables before a deployment instead of a list kept by hand.
  - Added, not in the source: `health` for an `/api/health` route, which the steps use to check a deployment.
- `implementation/server/providers.ts`: new; the providers and their cost notes, from `https://www.netlify.com/pricing/`, `https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/`, `https://www.netlify.com/legal/self-serve-subscription-agreement/`, `https://vercel.com/pricing`, `https://vercel.com/docs/limits` and `https://vercel.com/legal/terms`, all read on 2026-11-26.
- `implementation/server/settings.ts`: new; the settings template clod renders at install.
- `implementation/server/index.ts`: new; the entry module.
- `tests/web.test.ts`: new; checks the source's headers and each provider's steps.
- `examples/consumer.ts`: new.
