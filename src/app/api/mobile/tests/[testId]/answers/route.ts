import { getTestById } from "@/lib/tests";
import { submitAnswer } from "@/lib/progress-service";
import { authenticate, handle, jsonError } from "@/lib/mobile-auth";

/** Records one answer. The app sends which options were picked; the server works out the score. */
export async function POST(req: Request, ctx: { params: Promise<{ testId: string }> }) {
  return handle(async () => {
    const userId = await authenticate(req);
    if (userId instanceof Response) return userId;

    const test = getTestById(Number((await ctx.params).testId));
    if (!test) return jsonError(404, "not_found");

    const body = await req.json().catch(() => null);
    const { questionIndex, selected } = body ?? {};
    if (
      !Number.isInteger(questionIndex) ||
      !Array.isArray(selected) ||
      !selected.every((n: unknown) => Number.isInteger(n))
    ) {
      return jsonError(400, "invalid_body");
    }

    try {
      const progress = await submitAnswer(userId, test.id, questionIndex, selected);
      return Response.json({ progress }, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message.startsWith("Premium or Lifetime Access required")) {
        return jsonError(403, "premium_required");
      }
      if (message.startsWith("Invalid")) return jsonError(400, "invalid_body");
      throw err;
    }
  });
}
