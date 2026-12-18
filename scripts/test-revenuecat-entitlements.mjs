// Checks how RevenueCat answers are read. Run: node scripts/test-revenuecat-entitlements.mjs
import assert from "node:assert/strict";
import { evaluateSubscriber } from "../src/lib/revenuecat-entitlements.ts";

const now = new Date("2026-12-18T12:00:00Z");
const day = 86_400_000;
const iso = (offsetDays) => new Date(now.getTime() + offsetDays * day).toISOString();
const wrap = (subscriber) => ({ request_date: now.toISOString(), subscriber });

const cases = [];
const test = (name, fn) => cases.push([name, fn]);

test("nothing bought", () => {
  assert.equal(evaluateSubscriber(wrap({ entitlements: {}, subscriptions: {}, non_subscriptions: {} }), now).plan, null);
});

test("garbage input never grants access", () => {
  for (const junk of [null, undefined, "x", 5, [], {}, { subscriber: null }, { subscriber: { entitlements: "no" } }]) {
    assert.equal(evaluateSubscriber(junk, now).plan, null);
  }
});

test("active monthly subscription", () => {
  const g = evaluateSubscriber(
    wrap({
      entitlements: { premium: { product_identifier: "premium_monthly:monthly", expires_date: iso(20), purchase_date: iso(-10) } },
      subscriptions: { "premium_monthly:monthly": { purchase_date: iso(-10), store_transaction_id: "GPA.1111", unsubscribe_detected_at: null } },
    }),
    now
  );
  assert.equal(g.plan, "premium");
  assert.equal(g.premium.transactionId, "GPA.1111");
  assert.equal(g.premium.cancelAtPeriodEnd, false);
  assert.equal(g.premium.inGracePeriod, false);
});

test("switched off renewal keeps access until the end", () => {
  const g = evaluateSubscriber(
    wrap({
      entitlements: { premium: { product_identifier: "p:m", expires_date: iso(5) } },
      subscriptions: { "p:m": { purchase_date: iso(-25), unsubscribe_detected_at: iso(-3) } },
    }),
    now
  );
  assert.equal(g.plan, "premium");
  assert.equal(g.premium.cancelAtPeriodEnd, true);
});

test("expired subscription gives nothing", () => {
  const g = evaluateSubscriber(wrap({ entitlements: { premium: { product_identifier: "p:m", expires_date: iso(-1) } }, subscriptions: { "p:m": {} } }), now);
  assert.equal(g.plan, null);
});

test("failed payment in grace period keeps access", () => {
  const g = evaluateSubscriber(
    wrap({
      entitlements: { premium: { product_identifier: "p:m", expires_date: iso(-1), grace_period_expires_date: iso(2) } },
      subscriptions: { "p:m": { purchase_date: iso(-31) } },
    }),
    now
  );
  assert.equal(g.plan, "premium");
  assert.equal(g.premium.inGracePeriod, true);
  assert.equal(g.premium.accessUntil, iso(2));
});

test("refunded subscription gives nothing", () => {
  const g = evaluateSubscriber(
    wrap({ entitlements: { premium: { product_identifier: "p:m", expires_date: iso(20) } }, subscriptions: { "p:m": { refunded_at: iso(-1) } } }),
    now
  );
  assert.equal(g.plan, null);
});

test("lifetime purchase", () => {
  const g = evaluateSubscriber(
    wrap({
      entitlements: { lifetime: { product_identifier: "lifetime", expires_date: null } },
      non_subscriptions: { lifetime: [{ id: "abc", store_transaction_id: "GPA.2222", purchase_date: iso(-2) }] },
    }),
    now
  );
  assert.equal(g.plan, "lifetime");
  assert.equal(g.lifetime.transactionId, "GPA.2222");
});

test("refunded lifetime purchase gives nothing (marked refunded)", () => {
  const g = evaluateSubscriber(
    wrap({
      entitlements: { lifetime: { product_identifier: "lifetime", expires_date: null } },
      non_subscriptions: { lifetime: [{ id: "abc", purchase_date: iso(-2), refunded_at: iso(-1) }] },
    }),
    now
  );
  assert.equal(g.plan, null);
});

test("refunded lifetime purchase gives nothing (purchase removed from the list)", () => {
  const g = evaluateSubscriber(
    wrap({ entitlements: { lifetime: { product_identifier: "lifetime", expires_date: null } }, non_subscriptions: {} }),
    now
  );
  assert.equal(g.plan, null);
});

test("lifetime wins over an active subscription", () => {
  const g = evaluateSubscriber(
    wrap({
      entitlements: {
        lifetime: { product_identifier: "lifetime", expires_date: null },
        premium: { product_identifier: "p:m", expires_date: iso(10) },
      },
      subscriptions: { "p:m": { purchase_date: iso(-20) } },
      non_subscriptions: { lifetime: [{ id: "z", purchase_date: iso(-1) }] },
    }),
    now
  );
  assert.equal(g.plan, "lifetime");
  assert.ok(g.premium);
});

test("other entitlement names are ignored", () => {
  const g = evaluateSubscriber(wrap({ entitlements: { pro: { product_identifier: "x", expires_date: iso(30) } } }), now);
  assert.equal(g.plan, null);
});

let failed = 0;
for (const [name, fn] of cases) {
  try {
    fn();
    console.log("ok   ", name);
  } catch (err) {
    failed++;
    console.log("FAIL ", name, "\n     ", err.message);
  }
}
console.log(failed ? `${failed} failed` : `all ${cases.length} passed`);
process.exitCode = failed ? 1 : 0;
