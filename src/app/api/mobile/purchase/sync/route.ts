import { authenticate, handle, jsonError } from "@/lib/mobile-auth";
import { syncPlayPurchases } from "@/lib/play-billing";
import { BillingNotConfiguredError } from "@/lib/revenuecat";

/**
 * Called by the app right after a Google Play purchase (or "Restore purchases").
 * Asks RevenueCat what the member owns and updates their plan, then reports it back.
 * The app never says what was bought: only RevenueCat's own record counts.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const userId = await authenticate(req);
    if (userId instanceof Response) return userId;
    try {
      const result = await syncPlayPurchases(userId);
      return Response.json(result, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      if (err instanceof BillingNotConfiguredError) return jsonError(503, "billing_unavailable");
      throw err;
    }
  });
}
