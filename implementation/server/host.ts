import { NOTES, PROVIDERS } from "./providers.ts";
import type { Provider } from "./providers.ts";
import { rawSettings } from "./settings.ts";

export type SiteHostSettings = { provider: Provider; siteAddress: string; accountReference: string | null; port: number };

export const DEFAULT_SETTINGS: SiteHostSettings = { provider: "own-hardware", siteAddress: "http://localhost:3000", accountReference: null, port: 3000 };

// A value still in its {{name}} form (the source, before installation renders it) takes the default.
const unrendered = (value: unknown) => typeof value === "string" && /^\{\{[A-Za-z][A-Za-z0-9_.-]*\}\}$/.test(value);
const ADDRESS = /^https?:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[A-Za-z0-9_/-]*)?$/;
const SLUG = /^[a-z][a-z0-9-]{0,63}$/;
const ENVIRONMENT = /^[A-Z][A-Z0-9_]{0,63}$/;

function checkProvider(provider: unknown): Provider {
  if (!PROVIDERS.includes(provider as Provider)) throw new RangeError(`provider ${JSON.stringify(provider)} is not one of ${PROVIDERS.join(", ")}`);
  return provider as Provider;
}

// An http or https address without a trailing slash; a site may live under a path.
function checkAddress(address: unknown): string {
  if (typeof address !== "string" || !ADDRESS.test(address)) throw new RangeError(`siteAddress ${JSON.stringify(address)} is an address such as https://shop.example.com`);
  return address.replace(/\/+$/, "");
}

function checkPort(port: unknown): number {
  const value = typeof port === "string" && /^[0-9]{1,5}$/.test(port) ? Number(port) : port;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 65535) throw new RangeError("port is a whole number from 1 to 65535");
  return value;
}

export function settingsFrom(raw: { provider?: unknown; siteAddress?: unknown; accountReference?: unknown; port?: unknown }): SiteHostSettings {
  const pick = <K extends keyof SiteHostSettings>(key: K): unknown => (raw[key] === undefined || unrendered(raw[key]) ? DEFAULT_SETTINGS[key] : raw[key]);
  const account = pick("accountReference");
  if (account !== null && account !== "none" && (typeof account !== "string" || !SLUG.test(account))) throw new RangeError("accountReference is a slug, or none");
  return {
    provider: checkProvider(pick("provider")),
    siteAddress: checkAddress(pick("siteAddress")),
    accountReference: account === "none" ? null : (account as string | null),
    port: checkPort(pick("port")),
  };
}

export const installedSettings = (): SiteHostSettings => settingsFrom(rawSettings);

export const providers = (): Provider[] => [...PROVIDERS];

// The response headers every page and route gets. HSTS only over https.
export function securityHeaders(siteAddress: string = installedSettings().siteAddress): Array<{ key: string; value: string }> {
  const headers = [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ];
  if (checkAddress(siteAddress).startsWith("https://")) headers.unshift({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
  return headers;
}

type HeaderRule = { source: string; headers: Array<{ key: string; value: string }> };

// The application's next.config with the security headers on every path and without the X-Powered-By header. The
// application's own header rules come after them, so a rule of its own overrides a header of the same name on its paths.
export function nextConfig(base: Record<string, unknown> = {}, options: { siteAddress?: string } = {}): Record<string, unknown> {
  const headers = securityHeaders(options.siteAddress ?? installedSettings().siteAddress);
  const earlier = base.headers;
  if (earlier !== undefined && typeof earlier !== "function") throw new RangeError("next.config headers is an async function");
  return {
    ...base,
    poweredByHeader: false,
    async headers(): Promise<HeaderRule[]> {
      const declared = earlier ? await (earlier as () => Promise<HeaderRule[]>)() : [];
      return [{ source: "/(.*)", headers }, ...declared];
    },
  };
}

export type Declaration = { name: string; secret: boolean; required: boolean; description: string };

// Which required variables are unset or blank, so a deployment can stop before it starts without them.
export function checkEnvironment(declarations: Declaration[], env: Record<string, string | undefined> = process.env): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  for (const declaration of declarations) {
    if (typeof declaration?.name !== "string" || !ENVIRONMENT.test(declaration.name)) throw new RangeError(`${JSON.stringify(declaration?.name)} is not an environment variable name`);
    const value = env[declaration.name];
    if (declaration.required && (typeof value !== "string" || value.trim() === "") && !missing.includes(declaration.name)) missing.push(declaration.name);
  }
  return { ok: missing.length === 0, missing };
}

export type DeployStep = { description: string; command: string[] };
export type DeployOptions = { siteAddress?: string; accountReference?: string | null; port?: number; project?: string; variables?: string[] };

// The provider's project name: the subdomain of its own domain (example-studio.netlify.app), else the host with hyphens.
function projectName(host: string, suffix: string): string {
  const name = host.endsWith(suffix) ? host.slice(0, -suffix.length) : host.replace(/\./g, "-");
  return name.toLowerCase().slice(0, 63).replace(/-+$/, "");
}

// What to run, in order, to put the shop online with the provider. An empty command is a step done by hand.
export function deploySteps(provider: string, options: DeployOptions = {}): DeployStep[] {
  const chosen = checkProvider(provider);
  const installed = installedSettings();
  const siteAddress = checkAddress(options.siteAddress ?? installed.siteAddress);
  const given = options.accountReference === undefined ? installed.accountReference : options.accountReference;
  const team = given === "none" ? null : given;
  if (team !== null && (typeof team !== "string" || !SLUG.test(team))) throw new RangeError("accountReference is a slug, or none");
  const port = checkPort(options.port ?? installed.port);
  const variables = options.variables ?? [];
  for (const name of variables) if (typeof name !== "string" || !ENVIRONMENT.test(name)) throw new RangeError(`${JSON.stringify(name)} is not an environment variable name`);
  const host = new URL(siteAddress).hostname;
  const local = host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
  const health: DeployStep = { description: "Check that the shop answers", command: ["curl", "--fail", "--silent", `${siteAddress}/api/health`] };
  const listed = variables.length ? `: ${variables.join(", ")}` : "";
  if (chosen === "own-hardware") {
    const proxied = siteAddress.startsWith("https://") && !local;
    return [
      { description: "Install the exact dependencies from the lock file", command: ["npm", "ci"] },
      { description: `Put the shop's environment variables in .env.production beside package.json, never in git${listed}; next build and next start read it`, command: [] },
      { description: "Build with the application's build script, which runs next build", command: ["npm", "run", "build"] },
      proxied
        ? {
            description: `Start the shop on port ${port}, open to this machine only, so every request comes through Caddy, which writes the client's address; keep it running with the machine's service manager (systemd or launchd)`,
            command: ["npx", "next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
          }
        : { description: `Start the shop on port ${port}; keep it running with the machine's service manager (systemd or launchd)`, command: ["npx", "next", "start", "--port", String(port)] },
      ...(proxied
        ? [{
            description: `Serve ${host} over HTTPS: Caddy obtains its certificate, forwards to the shop and replaces any X-Forwarded-For a client sends with the address it sees`,
            command: ["caddy", "reverse-proxy", "--from", host, "--to", `127.0.0.1:${port}`],
          }]
        : []),
      health,
    ];
  }
  if (local) throw new RangeError(`${chosen} serves the shop at its public address, not ${siteAddress}: set siteAddress`);
  const project = options.project ?? projectName(host, chosen === "vercel-pro" ? ".vercel.app" : ".netlify.app");
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(project)) throw new RangeError(`project ${JSON.stringify(project)} is lower-case letters, digits and hyphens`);
  if (chosen === "vercel-pro") {
    const ownDomain = host.endsWith(".vercel.app");
    return [
      { description: "Install the Vercel command line tool", command: ["npm", "install", "--global", "vercel"] },
      { description: "Sign in (or set VERCEL_TOKEN to an access token)", command: ["vercel", "login"] },
      { description: `Link this folder to the Vercel project ${project}${team ? ` of the team ${team}` : ""}, creating it on the first run`, command: ["vercel", "link", "--yes", "--project", project, ...(team ? ["--scope", team] : [])] },
      ...(variables.length
        ? variables.map((name) => ({ description: `Add ${name} to production; the command asks for its value`, command: ["vercel", "env", "add", name, "--environment", "production"] }))
        : [{ description: "Add each environment variable the shop needs to production; the command asks for the name and value", command: ["vercel", "env", "add"] }]),
      { description: "Build on Vercel and deploy to production", command: ["vercel", "deploy", "--prod"] },
      ...(ownDomain ? [] : [{ description: `Add ${host} to the project in Vercel's domain settings and point its DNS at Vercel`, command: [] }]),
      health,
    ];
  }
  const ownDomain = host.endsWith(".netlify.app");
  return [
    { description: "Install the Netlify command line tool", command: ["npm", "install", "--global", "netlify-cli"] },
    { description: "Sign in (or set NETLIFY_AUTH_TOKEN to a personal access token)", command: ["netlify", "login"] },
    { description: `Create the Netlify project ${project}${team ? ` in the team ${team}` : ""} and link this folder to it (first deploy only)`, command: ["netlify", "sites:create", "--name", project, ...(team ? ["--account-slug", team] : [])] },
    { description: "Make builds that run on Netlify use Node.js 26, the version the shop's code is written for (Netlify's default is 24)", command: ["netlify", "env:set", "NODE_VERSION", "26"] },
    { description: "Make Netlify run the application's build script: netlify.toml beside package.json holds [build] command = \"npm run build\" and publish = \".next\" (Netlify's own choice for Next.js is next build)", command: [] },
    { description: `Copy the shop's environment variables, secrets included, from .env.production (never in git) to the project${listed}`, command: ["netlify", "env:import", ".env.production"] },
    { description: "Build on this machine (Netlify applies its Next.js adapter) and publish to production; add --remote to build on Netlify", command: ["netlify", "deploy", "--prod"] },
    ...(ownDomain ? [] : [{ description: `Add ${host} to the project in Netlify's domain settings and point its DNS at Netlify`, command: [] }]),
    health,
  ];
}

export function providerNotes(provider: string): string {
  return NOTES[checkProvider(provider)];
}

// The answer of the shop's /api/health route: up, never cached.
export function health(): Response {
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
