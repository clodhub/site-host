import { checkEnvironment, deploySteps, health, installedSettings, nextConfig, providerNotes } from "../implementation/server/index.ts";
import type { Declaration } from "../implementation/server/index.ts";

// The variables an Example Studio shop declares (names only; values live in the host's environment).
export const declarations: Declaration[] = [
  { name: "ADMIN_PIN", secret: true, required: true, description: "The owner's PIN for the admin pages" },
  { name: "MONGODB_URI", secret: true, required: true, description: "The MongoDB connection string" },
  { name: "STRIPE_SECRET_KEY", secret: true, required: true, description: "Stripe's secret API key" },
  { name: "STAFF_PIN", secret: true, required: false, description: "The PIN for staff at the desk" },
];

// next.config.mjs: export default nextConfig({ transpilePackages: [] })
export const config = nextConfig({ images: { formats: ["image/avif", "image/webp"] } }, { siteAddress: "https://studio.example.com" });

// app/api/health/route.ts: export const GET = () => health();
export const GET = (): Response => health();

// What the deployment agent shows the owner before it starts, and stops on.
export function plan(env: Record<string, string | undefined>): { ok: boolean; missing: string[]; notes: string; steps: string[] } {
  const settings = installedSettings();
  const ready = checkEnvironment(declarations, env);
  const steps = deploySteps(settings.provider, { siteAddress: settings.siteAddress, accountReference: settings.accountReference, variables: declarations.map((item) => item.name) });
  return { ...ready, notes: providerNotes(settings.provider), steps: steps.map((step) => (step.command.length ? step.command.join(" ") : `(by hand) ${step.description}`)) };
}
