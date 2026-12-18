import "server-only";
import { stripe } from "@/lib/stripe";
import { getBillingProvider } from "@/lib/billing-provider";
import { deleteSubscriber } from "@/lib/revenuecat";
import { supabaseAdmin } from "@/lib/supabase";

/** The member pays through Google Play and hasn't cancelled: only they can cancel it, in Play. */
export class ActivePlaySubscriptionError extends Error {
  constructor() {
    super("Cancel the Google Play subscription first");
  }
}

/**
 * Deletes a user's account and personal data.
 *  - Any subscription is cancelled first, so nobody is billed after deleting.
 *  - Test progress and contact messages are erased.
 *  - Payment records must be kept for tax (see the privacy policy). If the
 *    user has any, their row stays with every personal field stripped out;
 *    otherwise the row is removed.
 * Signing in with the same Google account afterwards starts a fresh account.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const { data: user, error } = await supabaseAdmin
    .from("users")
    .select("email, stripe_subscription_id, plan, premium_current_period_end, premium_cancel_at_period_end")
    .eq("id", userId)
    .single();
  if (error) throw new Error(`Couldn't load user: ${error.message}`);

  // Deleting must not leave someone still being charged by Google Play.
  // (Asked separately: it works even before the billing_provider column exists.)
  const billedByPlay = (await getBillingProvider(userId)) === "google_play";
  const stillBilledByPlay =
    billedByPlay &&
    user.plan === "premium" &&
    !user.premium_cancel_at_period_end &&
    !!user.premium_current_period_end &&
    new Date(user.premium_current_period_end).getTime() > Date.now();
  if (stillBilledByPlay) throw new ActivePlaySubscriptionError();

  // Stop billing first. If this fails, stop: the user must not be left
  // deleted but still paying.
  if (user.stripe_subscription_id) {
    try {
      await stripe.subscriptions.cancel(user.stripe_subscription_id);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code !== "resource_missing") throw err;
    }
  }

  const progress = await supabaseAdmin.from("mock_test_progress").delete().eq("user_id", userId);
  if (progress.error) throw new Error(progress.error.message);

  const byUser = await supabaseAdmin.from("contact_messages").delete().eq("user_id", userId);
  if (byUser.error) throw new Error(byUser.error.message);
  const emails = [...new Set([user.email, user.email.toLowerCase()])];
  const byEmail = await supabaseAdmin.from("contact_messages").delete().in("email", emails);
  if (byEmail.error) throw new Error(byEmail.error.message);

  const { count, error: countError } = await supabaseAdmin
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (countError) throw new Error(countError.message);

  if ((count ?? 0) > 0) {
    const { error: anonymiseError } = await supabaseAdmin
      .from("users")
      .update({
        google_sub: `deleted:${userId}`,
        email: `deleted-${userId}@deleted.invalid`,
        name: null,
        display_name: null,
        avatar_url: null,
        plan: "free",
        has_full_access: false,
        premium_status: null,
        premium_current_period_end: null,
        premium_cancel_at_period_end: false,
        stripe_subscription_id: null,
        ...(billedByPlay ? { billing_provider: null } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
    if (anonymiseError) throw new Error(anonymiseError.message);
  } else {
    const { error: deleteError } = await supabaseAdmin.from("users").delete().eq("id", userId);
    if (deleteError) throw new Error(deleteError.message);
  }

  // Last, so a failure above leaves the member able to try again: remove them from RevenueCat too.
  await deleteSubscriber(userId);
}
