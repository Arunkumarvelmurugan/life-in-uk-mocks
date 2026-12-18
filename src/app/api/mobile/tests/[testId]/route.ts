import { FREE_TEST_ID, getTestById } from "@/lib/tests";
import { getUserAccess } from "@/lib/supabase-users";
import { authenticate, handle, jsonError } from "@/lib/mobile-auth";

/** One test's questions. Paid tests are only sent to people with access. */
export async function GET(req: Request, ctx: { params: Promise<{ testId: string }> }) {
  return handle(async () => {
    const userId = await authenticate(req);
    if (userId instanceof Response) return userId;

    const { testId } = await ctx.params;
    const test = getTestById(Number(testId));
    if (!test) return jsonError(404, "not_found");

    if (test.id !== FREE_TEST_ID && !(await getUserAccess(userId)).hasAccess) {
      return jsonError(403, "premium_required");
    }
    return Response.json(test, { headers: { "Cache-Control": "no-store" } });
  });
}
