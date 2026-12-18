import "server-only";
import { createHmac } from "node:crypto";
import { SignJWT, createRemoteJWKSet, jwtVerify } from "jose";
import { supabaseAdmin } from "@/lib/supabase";

// Sign-in for the phone app. The app gets a Google ID token from the phone,
// trades it here for a token of ours, and sends that with every request.
// (The website keeps using its cookie session - nothing here touches it.)

const TOKEN_ISSUER = "lifeinukmocks.co.uk";
const TOKEN_AUDIENCE = "mobile-app";
const TOKEN_LIFETIME = "60d";

const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/** Derived from AUTH_SECRET so no new secret is needed, but a website session token can't be mistaken for one of these. */
function signingKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update("lifeinukmocks-mobile-token-v1").digest();
}

export interface GoogleIdentity {
  sub: string;
  email: string;
  name: string | null;
  picture: string | null;
}

/** Checks a Google ID token came from Google, for this site's client, and is unexpired. Throws if not. */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleIdentity> {
  const clientId = process.env.AUTH_GOOGLE_ID;
  if (!clientId) throw new Error("AUTH_GOOGLE_ID is not set");

  const { payload } = await jwtVerify(idToken, googleKeys, {
    issuer: GOOGLE_ISSUERS,
    audience: clientId,
  });
  if (!payload.sub || typeof payload.email !== "string" || payload.email_verified !== true) {
    throw new Error("Google token has no verified email");
  }
  return {
    sub: payload.sub,
    email: payload.email,
    name: typeof payload.name === "string" ? payload.name : null,
    picture: typeof payload.picture === "string" ? payload.picture : null,
  };
}

export async function signMobileToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(TOKEN_LIFETIME)
    .sign(signingKey());
}

function jsonError(status: number, error: string) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Identifies the signed-in user from the Authorization header. Returns their
 * id, or a ready-made 401 response. A deleted account's old token stops
 * working at once: the user row is checked on every request.
 */
export async function authenticate(req: Request): Promise<string | Response> {
  const header = req.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return jsonError(401, "unauthorized");

  let userId: string;
  try {
    const { payload } = await jwtVerify(token, signingKey(), {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      algorithms: ["HS256"],
    });
    if (!payload.sub) return jsonError(401, "unauthorized");
    userId = payload.sub;
  } catch {
    return jsonError(401, "unauthorized");
  }

  const { data, error } = await supabaseAdmin
    .from("users")
    .select("google_sub")
    .eq("id", userId)
    .maybeSingle();
  if (error) return jsonError(500, "server_error");
  if (!data || data.google_sub.startsWith("deleted:")) return jsonError(401, "unauthorized");

  return userId;
}

/** Runs a handler, turning any unexpected error into a plain 500 (details go to the server log only). */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    console.error("[mobile api]", err);
    return jsonError(500, "server_error");
  }
}

export { jsonError };
