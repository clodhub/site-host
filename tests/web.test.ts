import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_SETTINGS, checkEnvironment, deploySteps, health, installedSettings, nextConfig, providerNotes, providers, securityHeaders, settingsFrom,
} from "../implementation/server/index.ts";
import { GET, config, declarations, plan } from "../examples/consumer.ts";
import { importRendered, placeholders } from "./render.ts";

const template = new URL("../implementation/server/settings.ts", import.meta.url);
const commands = (steps: Array<{ command: string[] }>) => steps.map((step) => step.command.join(" "));

test("the settings template renders to the defaults", async () => {
  assert.deepEqual(placeholders(template).sort(), ["accountReference", "port", "provider", "siteAddress"]);
  // The defaults declared in authoring/spec.json collect.
  const rendered = await importRendered<{ rawSettings: Record<string, string> }>(template, { provider: "own-hardware", siteAddress: "http://localhost:3000", accountReference: "none", port: 3000 });
  assert.deepEqual(settingsFrom(rendered.rawSettings), DEFAULT_SETTINGS);
  assert.deepEqual(installedSettings(), { provider: "own-hardware", siteAddress: "http://localhost:3000", accountReference: null, port: 3000 });
});

test("settingsFrom takes the hosting job's provider and the site's address", () => {
  assert.deepEqual(settingsFrom({ provider: "netlify-free", siteAddress: "https://studio.example.com/", accountReference: "example-team", port: "8080" }),
    { provider: "netlify-free", siteAddress: "https://studio.example.com", accountReference: "example-team", port: 8080 });
  assert.equal(settingsFrom({ siteAddress: "https://example.com/shop" }).siteAddress, "https://example.com/shop");
  for (const bad of [{ provider: "vercel-hobby" }, { provider: "netlify" }, { siteAddress: "studio.example.com" }, { siteAddress: "https://studio.example.com?x=1" },
    { accountReference: "Example Team" }, { port: "0" }, { port: "70000" }, { port: "eighty" }]) {
    assert.throws(() => settingsFrom(bad), RangeError, JSON.stringify(bad));
  }
});

test("securityHeaders are the source's, HSTS only for https and without preload", () => {
  assert.deepEqual(securityHeaders("https://studio.example.com"), [
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ]);
  assert.deepEqual(securityHeaders("http://localhost:3000").map((header) => header.key), ["X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy"]);
  assert.deepEqual(securityHeaders(), securityHeaders("http://localhost:3000"));
  assert.throws(() => securityHeaders("ftp://example.com"), RangeError);
});

test("nextConfig puts the headers on every path before the application's own rules and drops X-Powered-By", async () => {
  const base = { images: { formats: ["image/webp"] }, async headers() { return [{ source: "/api/(.*)", headers: [{ key: "Cache-Control", value: "no-store" }] }]; } };
  const merged = nextConfig(base, { siteAddress: "https://studio.example.com" });
  assert.equal(merged.poweredByHeader, false);
  assert.deepEqual(merged.images, base.images);
  const rules = await (merged.headers as () => Promise<Array<{ source: string; headers: unknown[] }>>)();
  assert.deepEqual(rules.map((rule) => rule.source), ["/(.*)", "/api/(.*)"]);
  assert.deepEqual(rules[0].headers, securityHeaders("https://studio.example.com"));
  assert.deepEqual(await (nextConfig().headers as () => Promise<unknown[]>)(), [{ source: "/(.*)", headers: securityHeaders("http://localhost:3000") }]);
  assert.throws(() => nextConfig({ headers: [] }), RangeError);
  assert.equal(config.poweredByHeader, false);
});

test("checkEnvironment lists the required variables that are unset or blank", () => {
  assert.deepEqual(checkEnvironment(declarations, { ADMIN_PIN: "1234-5678", MONGODB_URI: " ", STRIPE_SECRET_KEY: "sk_test_x" }), { ok: false, missing: ["MONGODB_URI"] });
  assert.deepEqual(checkEnvironment(declarations, { ADMIN_PIN: "a", MONGODB_URI: "b", STRIPE_SECRET_KEY: "c" }), { ok: true, missing: [] });
  assert.deepEqual(checkEnvironment([...declarations, declarations[0]], {}), { ok: false, missing: ["ADMIN_PIN", "MONGODB_URI", "STRIPE_SECRET_KEY"] });
  assert.equal(checkEnvironment([{ name: "PATH", secret: false, required: true, description: "always set" }]).ok, true);
  assert.throws(() => checkEnvironment([{ name: "admin-pin", secret: true, required: true, description: "" }], {}), RangeError);
});

test("own hardware: next build, then next start behind the owner's TLS proxy", () => {
  const steps = deploySteps("own-hardware", { siteAddress: "https://studio.example.com", port: 3100, variables: ["ADMIN_PIN"] });
  assert.deepEqual(commands(steps), ["npm ci", "", "npm run build", "npx next start --hostname 127.0.0.1 --port 3100",
    "caddy reverse-proxy --from studio.example.com --to 127.0.0.1:3100", "curl --fail --silent https://studio.example.com/api/health"]);
  assert.match(steps[1].description, /\.env\.production.*ADMIN_PIN/);
  // Behind Caddy the shop listens on this machine only: nobody reaches it around the proxy with an X-Forwarded-For of their own.
  assert.match(steps[3].description, /this machine only/);
  assert.deepEqual(commands(deploySteps("own-hardware", { siteAddress: "http://localhost:3000" })), ["npm ci", "", "npm run build", "npx next start --port 3000",
    "curl --fail --silent http://localhost:3000/api/health"]);
});

test("Netlify: create and link the project in the team, import the variables, deploy to production, point the domain", () => {
  const steps = deploySteps("netlify-free", { siteAddress: "https://studio.example.com", accountReference: "example-team" });
  assert.deepEqual(commands(steps), ["npm install --global netlify-cli", "netlify login", "netlify sites:create --name studio-example-com --account-slug example-team",
    "netlify env:set NODE_VERSION 26", "", "netlify env:import .env.production", "netlify deploy --prod", "", "curl --fail --silent https://studio.example.com/api/health"]);
  assert.match(steps[4].description, /npm run build/);
  assert.match(steps[7].description, /studio\.example\.com.*Netlify's domain settings/);
  const own = deploySteps("netlify-personal", { siteAddress: "https://example-studio.netlify.app", accountReference: "none" });
  assert.deepEqual(commands(own).slice(2, 7), ["netlify sites:create --name example-studio", "netlify env:set NODE_VERSION 26", "", "netlify env:import .env.production", "netlify deploy --prod"]);
  assert.equal(commands(own).filter((command) => command === "").length, 1);
  assert.throws(() => deploySteps("netlify-free", { siteAddress: "https://studio.example.com", project: "Studio" }), RangeError);
  assert.throws(() => deploySteps("netlify-free", { siteAddress: "http://localhost:3000" }), /public address/);
});

test("Vercel Pro: link the project in the team, add each variable to production, deploy", () => {
  const steps = deploySteps("vercel-pro", { siteAddress: "https://studio.example.com", accountReference: "example-team", project: "example-studio", variables: ["ADMIN_PIN", "MONGODB_URI"] });
  assert.deepEqual(commands(steps), ["npm install --global vercel", "vercel login", "vercel link --yes --project example-studio --scope example-team",
    "vercel env add ADMIN_PIN --environment production", "vercel env add MONGODB_URI --environment production", "vercel deploy --prod", "",
    "curl --fail --silent https://studio.example.com/api/health"]);
  assert.deepEqual(commands(deploySteps("vercel-pro", { siteAddress: "https://example-studio.vercel.app", accountReference: null })).slice(2, 5),
    ["vercel link --yes --project example-studio", "vercel env add", "vercel deploy --prod"]);
  assert.throws(() => deploySteps("vercel-hobby"), RangeError);
  assert.throws(() => deploySteps("vercel-pro"), /public address/);
  assert.throws(() => deploySteps("vercel-pro", { variables: ["not a name"] }), RangeError);
});

test("the providers are the suitability profiles, each with notes that name their sources", () => {
  const suitability = JSON.parse(readFileSync(new URL("../suitability.json", import.meta.url), "utf8"));
  assert.deepEqual(providers(), suitability.profiles.map((profile: { id: string }) => profile.id));
  for (const provider of providers()) {
    assert.ok(providerNotes(provider).length > 100, provider);
    assert.ok(deploySteps(provider, { siteAddress: "https://studio.example.com" }).length >= 3, provider);
  }
  for (const provider of ["netlify-free", "netlify-personal", "vercel-pro"]) assert.match(providerNotes(provider), /https:\/\//);
  assert.match(providerNotes("vercel-pro"), /Hobby plan is not offered/);
  assert.match(providerNotes("netlify-free"), /300 credits/);
  assert.throws(() => providerNotes("heroku"), RangeError);
});

test("health answers ok and is never cached", async () => {
  const response = health();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(await GET().json(), { ok: true });
});

test("the example plan stops on a missing variable and lists the installed provider's steps", () => {
  const result = plan({ ADMIN_PIN: "1234-5678" });
  assert.equal(result.ok, false);
  assert.deepEqual(result.missing, ["MONGODB_URI", "STRIPE_SECRET_KEY"]);
  assert.match(result.notes, /owner's machine/);
  assert.equal(result.steps[0], "npm ci");
  assert.match(result.steps[1], /^\(by hand\) .*ADMIN_PIN, MONGODB_URI, STRIPE_SECRET_KEY, STAFF_PIN/);
});
