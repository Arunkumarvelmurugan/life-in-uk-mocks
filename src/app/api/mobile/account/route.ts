import { ActivePlaySubscriptionError, deleteAccount } from "@/lib/account-deletion";
import { authenticate, handle, jsonError } from "@/lib/mobile-auth";

/** Deletes the signed-in user's account (required by both app stores). */
export async function DELETE(req: Request) {
  return handle(async () => {
    const userId = await authenticate(req);
    if (userId instanceof Response) return userId;
    try {
      await deleteAccount(userId);
    } catch (err) {
      // Only the member can cancel a Google Play subscription (in Play), so we can't do it for them.
      if (err instanceof ActivePlaySubscriptionError) return jsonError(409, "cancel_play_subscription_first");
      throw err;
    }
    return new Response(null, { status: 204 });
  });
}
