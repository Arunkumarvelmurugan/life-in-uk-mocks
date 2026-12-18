import "server-only";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase";
import { getUserAccess } from "@/lib/supabase-users";
import { REGULAR_PRICE_LIFETIME_GBP, REGULAR_PRICE_PREMIUM_GBP } from "@/lib/pricing";
import { fetchSubscriber } from "@/lib/revenuecat";
import { evaluateSubscriber } from "@/lib/revenuecat-entitlements";

/**
 * Brings one member's plan in line with what they own through Google Play (via RevenueCat).
 * Safe to run any number of times: after a purchase, on RevenueCat's webhook, on restore.
 *
 * Members billed by Stripe are never changed by this, other than a Lifetime purchase, which
 * (like on the website) also cancels their Premium subscription so they are not billed twice.
 */
export async function syncPlayPurchases(userId: string): Promise<{ plan: string; hasAccess: boolean }> {
  const grant = evaluateSubscriber(await fetchSubscriber(userId));

  const { data: user, error } = await supabaseAdmin
    .from("users")
    .select("plan, billing_provider, stripe_subscription_id")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`Couldn't read the user: ${error.message}`);
  if (!user) throw new Error("User not found");

  const billedByPlay = user.billing_provider === "google_play";
  const now = new Date().toISOString();

  if (grant.plan === "lifetime" && grant.lifetime) {
    if (user.plan !== "lifetime") {
      if (user.stripe_subscription_id) {
        await stripe.subscriptions.cancel(user.stripe_subscription_id).catch(() => {
          // Already ended on Stripe's side.
        });
      }
      await updateUser(userId, {
        plan: "lifetime",
        has_full_access: true,
        premium_status: null,
        premium_current_period_end: null,
        premium_cancel_at_period_end: false,
        stripe_subscription_id: null,
        billing_provider: "google_play",
        updated_at: now,
      });
    }
    await recordPlayPayment(userId, "lifetime", grant.lifetime.transactionId, REGULAR_PRICE_LIFETIME_GBP);
  } else if (grant.plan === "premium" && grant.premium) {
    // Never take over a member who already has a working plan of their own.
    const hasOtherPlan = user.plan === "lifetime" || (!billedByPlay && user.plan === "premium" && (await getUserAccess(userId)).hasAccess);
    if (!hasOtherPlan) {
      await updateUser(userId, {
        plan: "premium",
        has_full_access: true,
        premium_status: grant.premium.inGracePeriod ? "past_due" : "active",
        premium_current_period_end: grant.premium.accessUntil,
        premium_cancel_at_period_end: grant.premium.cancelAtPeriodEnd,
        billing_provider: "google_play",
        updated_at: now,
      });
      await recordPlayPayment(userId, "premium", grant.premium.transactionId, REGULAR_PRICE_PREMIUM_GBP);
    }
  } else if (billedByPlay) {
    if (user.plan === "lifetime") {
      // The purchase is gone: Google refunded it (for example under the Pass Guarantee).
      await updateUser(userId, {
        plan: "free",
        has_full_access: false,
        premium_status: null,
        premium_current_period_end: null,
        premium_cancel_at_period_end: false,
        billing_provider: null,
        updated_at: now,
      });
      const { error: refundError } = await supabaseAdmin
        .from("payments")
        .update({ status: "refunded" })
        .eq("user_id", userId)
        .eq("provider", "google_play")
        .eq("plan", "lifetime")
        .eq("status", "paid");
      if (refundError) throw new Error(`Couldn't mark the payment refunded: ${refundError.message}`);
    } else if (user.plan === "premium") {
      // Ended or refunded. The row stays "premium", which the app and website show as "Premium (expired)".
      await updateUser(userId, {
        has_full_access: false,
        premium_status: "canceled",
        premium_cancel_at_period_end: false,
        updated_at: now,
      });
    }
  }

  const access = await getUserAccess(userId);
  return { plan: access.plan, hasAccess: access.hasAccess };
}

async function updateUser(userId: string, fields: Record<string, unknown>) {
  const { error } = await supabaseAdmin.from("users").update(fields).eq("id", userId);
  if (error) throw new Error(`Couldn't update the user: ${error.message}`);
}

/** Records a Play payment once; Google's order id makes repeats harmless. */
async function recordPlayPayment(userId: string, plan: "premium" | "lifetime", transactionId: string, priceGbp: number) {
  const { data: existing, error: lookupError } = await supabaseAdmin
    .from("payments")
    .select("id")
    .eq("play_transaction_id", transactionId)
    .maybeSingle();
  if (lookupError) throw new Error(`Couldn't look up the payment: ${lookupError.message}`);
  if (existing) return;

  const { error } = await supabaseAdmin.from("payments").insert({
    user_id: userId,
    plan,
    provider: "google_play",
    play_transaction_id: transactionId,
    // The list price. Google, not us, is the seller of record for Play purchases.
    amount: Math.round(priceGbp * 100),
    currency: "gbp",
    status: "paid",
  });
  // 23505: a parallel sync recorded the same order first.
  if (error && error.code !== "23505") throw new Error(`Couldn't record the payment: ${error.message}`);
}
