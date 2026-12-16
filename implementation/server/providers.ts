// Where the shop can run: the profile ids of suitability.json, which the recipe's hosting job writes into the provider setting.
export const PROVIDERS = ["own-hardware", "netlify-free", "netlify-personal", "vercel-pro"] as const;
export type Provider = (typeof PROVIDERS)[number];

const STATELESS = "Functions keep no memory or disk between requests: use mongodb-records, not memory-records.";

// Prices and limits as Netlify's and Vercel's pages stated them on 2026-11-26; check the pages again before quoting them.
export const NOTES: Record<Provider, string> = {
  "own-hardware": "The owner's machine runs next start for the shop. No provider charges or limits apply; the machine, its power, a fixed "
    + "address or dynamic DNS name, the TLS proxy (Caddy obtains the certificate itself, and the shop listens on the machine only, "
    + "behind it), backups and updates are the owner's. One "
    + "process keeps its memory and disk between requests, so memory-records works here.",
  "netlify-free": "Netlify Free: no charge, 300 credits a month with a hard limit. A production deploy uses 15 credits, compute 10 per GB-hour, "
    + "bandwidth 20 per GB and web requests 2 per 10,000. When the credits run out every project of the team is paused and shows Site not "
    + "available until the next month; this plan cannot buy more. Netlify's Self-Serve Subscription Agreement sets no non-commercial limit "
    + "on the free tier, but gives it no service level commitment and lets Netlify suspend free sites. " + STATELESS
    + " Sources: https://www.netlify.com/pricing/, https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/"
    + " and https://www.netlify.com/legal/self-serve-subscription-agreement/",
  "netlify-personal": "Netlify Personal: $9 a month for 1,000 credits a month, used at the free plan's rates (a production deploy 15 credits, "
    + "compute 10 per GB-hour, bandwidth 20 per GB, web requests 2 per 10,000). Auto recharge, off by default, buys 500 more credits for $5 "
    + "whenever they run out; with it off the projects pause at the limit as on the free plan. Adds smart secret detection, a day of "
    + "observability and priority email support. " + STATELESS
    + " Sources: https://www.netlify.com/pricing/ and https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/",
  "vercel-pro": "Vercel Pro: $20 a month per developer seat, with $20 of usage credit a month; usage beyond it is charged on demand: 10 million "
    + "CDN requests and 1 TB of fast data transfer a month are included, then from $2 per million requests and $0.15 per GB; function "
    + "invocations $0.60 per million; active CPU from $0.128 an hour. A new Pro team has an on-demand budget of $200 and can pause its "
    + "projects when it is reached. Functions run for up to 300 seconds by default. Vercel's Hobby plan is not offered: Vercel's Terms of "
    + "Service (section 4) allow it only for personal or non-commercial use, and a shop is commercial. " + STATELESS
    + " Sources: https://vercel.com/pricing, https://vercel.com/docs/limits and https://vercel.com/legal/terms",
};
