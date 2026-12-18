import { getTestById } from "@/lib/tests";
import { getProgressForTest, resetTestProgress } from "@/lib/progress-service";
import { authenticate, handle, jsonError } from "@/lib/mobile-auth";

type Ctx = { params: Promise<{ testId: string }> };

async function resolve(req: Request, ctx: Ctx) {
  const userId = await authenticate(req);
  if (userId instanceof Response) return userId;
  const test = getTestById(Number((await ctx.params).testId));
  if (!test) return jsonError(404, "not_found");
  return { userId, test };
}

function isPremiumError(err: unknown) {
  return err instanceof Error && err.message.startsWith("Premium or Lifetime Access required");
}

export async function GET(req: Request, ctx: Ctx) {
  return handle(async () => {
    const found = await resolve(req, ctx);
    if (found instanceof Response) return found;
    try {
      const progress = await getProgressForTest(found.userId, found.test.id);
      return Response.json({ progress }, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      if (isPremiumError(err)) return jsonError(403, "premium_required");
      throw err;
    }
  });
}

export async function DELETE(req: Request, ctx: Ctx) {
  return handle(async () => {
    const found = await resolve(req, ctx);
    if (found instanceof Response) return found;
    try {
      await resetTestProgress(found.userId, found.test.id);
      return new Response(null, { status: 204 });
    } catch (err) {
      if (isPremiumError(err)) return jsonError(403, "premium_required");
      throw err;
    }
  });
}
