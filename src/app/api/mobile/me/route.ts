import { getUserAccess, getUserDisplayName } from "@/lib/supabase-users";
import { supabaseAdmin } from "@/lib/supabase";
import { getBillingProvider } from "@/lib/billing-provider";
import { authenticate, handle } from "@/lib/mobile-auth";

export async function GET(req: Request) {
  return handle(async () => {
    const userId = await authenticate(req);
    if (userId instanceof Response) return userId;

    const [access, name, row, billingProvider] = await Promise.all([
      getUserAccess(userId),
      getUserDisplayName(userId),
      supabaseAdmin.from("users").select("email").eq("id", userId).single(),
      getBillingProvider(userId),
    ]);
    return Response.json(
      {
        user: { id: userId, name, email: row.data?.email ?? null },
        plan: access.plan,
        hasAccess: access.hasAccess,
        billingProvider,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  });
}
