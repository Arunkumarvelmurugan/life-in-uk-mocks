import { getBillingProvider } from "@/lib/billing-provider";
import { getUserAccess, upsertUser } from "@/lib/supabase-users";
import { sendWelcomeEmail } from "@/lib/transactional-emails";
import { handle, jsonError, signMobileToken, verifyGoogleIdToken } from "@/lib/mobile-auth";

/** Trades a Google ID token (from the phone's Google sign-in) for an app token. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => null);
    const idToken = typeof body?.idToken === "string" ? body.idToken : null;
    if (!idToken) return jsonError(400, "missing_token");

    let identity;
    try {
      identity = await verifyGoogleIdToken(idToken);
    } catch {
      return jsonError(401, "invalid_google_token");
    }

    const { userId, isNewUser } = await upsertUser({
      googleSub: identity.sub,
      email: identity.email,
      name: identity.name,
      avatarUrl: identity.picture,
    });
    if (isNewUser) {
      try {
        await sendWelcomeEmail({ email: identity.email, name: identity.name });
      } catch (err) {
        console.error("[mobile api] welcome email failed", err);
      }
    }

    const access = await getUserAccess(userId);
    return Response.json(
      {
        token: await signMobileToken(userId),
        user: { id: userId, name: identity.name, email: identity.email },
        plan: access.plan,
        hasAccess: access.hasAccess,
        billingProvider: await getBillingProvider(userId),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  });
}
