import { getUserAccess, getUserDisplayName } from "@/lib/supabase-users";
import { supabaseAdmin } from "@/lib/supabase";
import { authenticate, handle } from "@/lib/mobile-auth";

export async function GET(req: Request) {
  return handle(async () => {
    const userId = await authenticate(req);
    if (userId instanceof Response) return userId;

    const [access, name, row] = await Promise.all([
      getUserAccess(userId),
      getUserDisplayName(userId),
      supabaseAdmin.from("users").select("email").eq("id", userId).single(),
    ]);
    return Response.json(
      {
        user: { id: userId, name, email: row.data?.email ?? null },
        plan: access.plan,
        hasAccess: access.hasAccess,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  });
}
