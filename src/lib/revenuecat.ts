import "server-only";

// Needs two settings in Vercel (see mobile/README.md):
//  - REVENUECAT_SECRET_API_KEY: RevenueCat's secret key (starts "sk_"). Never goes in the app.
//  - REVENUECAT_WEBHOOK_AUTH: a long random text that RevenueCat sends with each webhook.

const API = "https://api.revenuecat.com/v1";

export class BillingNotConfiguredError extends Error {
  constructor() {
    super("Google Play billing is not configured");
  }
}

export const isBillingConfigured = () => !!process.env.REVENUECAT_SECRET_API_KEY && !!process.env.REVENUECAT_WEBHOOK_AUTH;

function secretKey() {
  const key = process.env.REVENUECAT_SECRET_API_KEY;
  if (!key) throw new BillingNotConfiguredError();
  return key;
}

/** What RevenueCat currently knows about one member. The member id is our own user id. */
export async function fetchSubscriber(userId: string): Promise<unknown> {
  const res = await fetch(`${API}/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${secretKey()}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`RevenueCat answered ${res.status}`);
  return res.json();
}

/** Removes the member's record at RevenueCat (account deletion). Best effort. */
export async function deleteSubscriber(userId: string): Promise<void> {
  if (!process.env.REVENUECAT_SECRET_API_KEY) return;
  await fetch(`${API}/subscribers/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${secretKey()}` },
  }).catch(() => undefined);
}
