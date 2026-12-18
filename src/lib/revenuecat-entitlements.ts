// Reads what RevenueCat says a member owns. No imports on purpose: this is plain logic
// that can be tested on its own (see scripts/test-revenuecat-entitlements.mjs).
//
// In RevenueCat there are two entitlements, named below. Each is unlocked by a Google Play
// product: "premium" by a monthly subscription, "lifetime" by a one-time purchase.

export const PREMIUM_ENTITLEMENT = "premium";
export const LIFETIME_ENTITLEMENT = "lifetime";

export interface PlayGrant {
  /** What the member currently has through Google Play. Lifetime wins if both are active. */
  plan: "lifetime" | "premium" | null;
  lifetime: { transactionId: string; purchasedAt: string } | null;
  premium: {
    transactionId: string;
    /** When access ends (grace period included). */
    accessUntil: string;
    /** True while Google is retrying a failed payment. */
    inGracePeriod: boolean;
    /** True once the member has switched off renewal. */
    cancelAtPeriodEnd: boolean;
  } | null;
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const time = (v: unknown): number | null => {
  const s = str(v);
  const t = s ? Date.parse(s) : NaN;
  return Number.isNaN(t) ? null : t;
};

/** `body` is the JSON from RevenueCat's GET /v1/subscribers/{id}. */
export function evaluateSubscriber(body: unknown, now: Date = new Date()): PlayGrant {
  const subscriber = obj(obj(body).subscriber);
  const entitlements = obj(subscriber.entitlements);
  const subscriptions = obj(subscriber.subscriptions);
  const nonSubscriptions = obj(subscriber.non_subscriptions);
  const nowMs = now.getTime();

  // Lifetime: a one-time purchase. It counts only while RevenueCat still lists the purchase,
  // so a purchase Google has refunded stops counting.
  let lifetime: PlayGrant["lifetime"] = null;
  const lifetimeEntitlement = obj(entitlements[LIFETIME_ENTITLEMENT]);
  const lifetimeProduct = str(lifetimeEntitlement.product_identifier);
  if (lifetimeProduct) {
    const expires = time(lifetimeEntitlement.expires_date);
    const stillValid = expires === null || expires > nowMs;
    const purchases = Array.isArray(nonSubscriptions[lifetimeProduct]) ? (nonSubscriptions[lifetimeProduct] as unknown[]) : [];
    const live = purchases.map(obj).filter((p) => !str(p.refunded_at));
    const latest = live[live.length - 1];
    if (stillValid && latest) {
      lifetime = {
        transactionId: str(latest.store_transaction_id) ?? str(latest.id) ?? `${lifetimeProduct}:${str(latest.purchase_date)}`,
        purchasedAt: str(latest.purchase_date) ?? now.toISOString(),
      };
    }
  }

  // Premium: a subscription. Active until its expiry, or its grace period while a payment is retried.
  let premium: PlayGrant["premium"] = null;
  const premiumEntitlement = obj(entitlements[PREMIUM_ENTITLEMENT]);
  const premiumProduct = str(premiumEntitlement.product_identifier);
  if (premiumProduct) {
    const subscription = obj(subscriptions[premiumProduct]);
    const expires = time(premiumEntitlement.expires_date);
    const grace = time(premiumEntitlement.grace_period_expires_date);
    const refunded = !!str(subscription.refunded_at);
    const accessUntil = Math.max(expires ?? 0, grace ?? 0);
    if (!refunded && accessUntil > nowMs) {
      premium = {
        transactionId:
          str(subscription.store_transaction_id) ?? `${premiumProduct}:${str(subscription.purchase_date) ?? str(premiumEntitlement.purchase_date)}`,
        accessUntil: new Date(accessUntil).toISOString(),
        inGracePeriod: (expires ?? 0) <= nowMs && (grace ?? 0) > nowMs,
        cancelAtPeriodEnd: !!str(subscription.unsubscribe_detected_at),
      };
    }
  }

  return { plan: lifetime ? "lifetime" : premium ? "premium" : null, lifetime, premium };
}
