import { deleteAccount } from "@/lib/account-deletion";
import { authenticate, handle } from "@/lib/mobile-auth";

/** Deletes the signed-in user's account (required by both app stores). */
export async function DELETE(req: Request) {
  return handle(async () => {
    const userId = await authenticate(req);
    if (userId instanceof Response) return userId;
    await deleteAccount(userId);
    return new Response(null, { status: 204 });
  });
}
