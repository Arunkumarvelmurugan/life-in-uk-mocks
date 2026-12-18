import { createHash, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { syncPlayPurchases } from "@/lib/play-billing";
import { isBillingConfigured } from "@/lib/revenuecat";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sameSecret(given: string, expected: string) {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(given), hash(expected));
}

/**
 * RevenueCat calls this on every purchase, renewal, cancellation, expiry and refund.
 * The event itself is not trusted for what happened: it only says whose purchases changed,
 * and we then ask RevenueCat for the real, current state (syncPlayPurchases).
 */
export async function POST(req: Request) {
  if (!isBillingConfigured()) return Response.json({ error: "billing_unavailable" }, { status: 503 });

  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!given || !sameSecret(given, process.env.REVENUECAT_WEBHOOK_AUTH!)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const event = body && typeof body === "object" ? (body as { event?: Record<string, unknown> }).event : null;
  if (!event) return Response.json({ error: "invalid_body" }, { status: 400 });

  // A purchase can move between members ("TRANSFER"): refresh everyone named.
  const named = [event.app_user_id, ...(asList(event.transferred_from)), ...(asList(event.transferred_to))];
  const userIds = [...new Set(named.filter((id): id is string => typeof id === "string" && UUID.test(id)))];

  try {
    for (const userId of userIds) {
      const { data, error } = await supabaseAdmin.from("users").select("id").eq("id", userId).maybeSingle();
      if (error) throw new Error(error.message);
      if (data) await syncPlayPurchases(userId);
    }
  } catch (err) {
    console.error("[revenuecat webhook]", err);
    // An error status makes RevenueCat try again later.
    return Response.json({ error: "server_error" }, { status: 500 });
  }
  return Response.json({ ok: true });
}

const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
