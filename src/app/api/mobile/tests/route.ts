import { FREE_TEST_ID, mockTests } from "@/lib/tests";
import { getUserAccess } from "@/lib/supabase-users";
import { getAllProgress } from "@/lib/progress-service";
import { authenticate, handle } from "@/lib/mobile-auth";

/** The test list: titles, which are locked for this user, and their progress. Questions come from /tests/[id]. */
export async function GET(req: Request) {
  return handle(async () => {
    const userId = await authenticate(req);
    if (userId instanceof Response) return userId;

    const [access, progress] = await Promise.all([getUserAccess(userId), getAllProgress(userId)]);
    const tests = mockTests.map((test) => {
      const saved = progress[test.id];
      return {
        id: test.id,
        title: test.title,
        questionCount: test.questions.length,
        locked: test.id !== FREE_TEST_ID && !access.hasAccess,
        answered: saved ? Object.keys(saved.answers).length : 0,
        score: saved?.score ?? null,
      };
    });
    return Response.json({ tests, plan: access.plan }, { headers: { "Cache-Control": "no-store" } });
  });
}
