import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { ApiError, api, clearToken, getToken, onUnauthorized, setToken } from "./api";
import { GOOGLE_WEB_CLIENT_ID } from "./config";
import { freeTest } from "./free-test";
import { clearLocalProgress, getLocalProgress } from "./local-progress";
import { clearMemberData } from "./offline";
import { disconnectPurchases } from "./purchases";

export interface AppUser {
  id: string;
  name: string | null;
  email: string | null;
}

interface SignInResponse {
  token: string;
  user: AppUser;
  plan: string;
  hasAccess: boolean;
  /** Who bills this member: "google_play", or null (Stripe on the website, or never paid). */
  billingProvider?: "google_play" | null;
}

type State =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; user: AppUser; plan: string; hasAccess: boolean; billingProvider: "google_play" | null };

interface Session {
  state: State;
  /** Resolves with an error message to show, or null on success or when the user simply backed out. */
  signIn: () => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
  /** Re-reads the plan from the server (after a purchase). */
  refresh: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);
const USER_KEY = "auth:user";

let googleReady = false;
async function initGoogle() {
  if (googleReady) return;
  await SocialLogin.initialize({
    // skipAuth...: we only need the ID token, not a Google API access token.
    google: { webClientId: GOOGLE_WEB_CLIENT_ID, skipAuthOnlyAuthorizationAfterSignIn: true },
  });
  googleReady = true;
}

/** Answers given before signing in belong to the new account too, unless it already has some. */
async function moveLocalProgress() {
  const local = await getLocalProgress(freeTest.id);
  if (!local || Object.keys(local.answers).length === 0) return;
  try {
    const { progress } = await api<{ progress: { answers: object } | null }>(
      `/api/mobile/tests/${freeTest.id}/progress`
    );
    if (progress && Object.keys(progress.answers).length > 0) return;
    for (const [index, selected] of Object.entries(local.answers)) {
      await api(`/api/mobile/tests/${freeTest.id}/answers`, {
        method: "POST",
        body: { questionIndex: Number(index), selected },
      });
    }
    await clearLocalProgress(freeTest.id);
  } catch {
    // Keep the local copy; it is tried again at the next sign-in.
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });

  const refresh = useCallback(async () => {
    if (!(await getToken())) return setState({ status: "signedOut" });
    try {
      const me = await api<{ user: AppUser; plan: string; hasAccess: boolean; billingProvider?: "google_play" | null }>("/api/mobile/me");
      await Preferences.set({ key: USER_KEY, value: JSON.stringify(me) });
      setState({ status: "signedIn", ...me, billingProvider: me.billingProvider ?? null });
    } catch (err) {
      if (err instanceof ApiError && err.isOffline) {
        // No connection: stay signed in with what we last knew.
        const cached = (await Preferences.get({ key: USER_KEY })).value;
        if (cached) {
          const saved = JSON.parse(cached);
          // Older versions saved only the user; the plan is then unknown until we are online.
          const { user = saved, plan = "free", hasAccess = false, billingProvider = null } = saved;
          return setState({ status: "signedIn", user, plan, hasAccess, billingProvider });
        }
      }
      setState({ status: "signedOut" });
    }
  }, []);

  useEffect(() => {
    refresh();
    return onUnauthorized(() => setState({ status: "signedOut" }));
  }, [refresh]);

  const signIn = useCallback(async () => {
    try {
      await initGoogle();
      const { result } = await SocialLogin.login({ provider: "google", options: {} });
      if (result.responseType !== "online" || !result.idToken) return "Google didn't send back a sign-in. Please try again.";

      const response = await api<SignInResponse>("/api/mobile/auth/google", {
        method: "POST",
        body: { idToken: result.idToken },
        signedIn: false,
      });
      await setToken(response.token);
      const { user, plan, hasAccess } = response;
      const billingProvider = response.billingProvider ?? null;
      await Preferences.set({ key: USER_KEY, value: JSON.stringify({ user, plan, hasAccess, billingProvider }) });
      await moveLocalProgress();
      setState({ status: "signedIn", user: response.user, plan: response.plan, hasAccess: response.hasAccess, billingProvider });
      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/cancel/i.test(message)) return null;
      if (err instanceof ApiError && err.isOffline) return "No connection. Check your internet and try again.";
      console.error("sign-in failed", err);
      return "Couldn't sign you in. Please try again.";
    }
  }, []);

  const signOut = useCallback(async () => {
    await clearToken();
    await Preferences.remove({ key: USER_KEY });
    await clearMemberData();
    await disconnectPurchases();
    if (Capacitor.isNativePlatform()) {
      try {
        await initGoogle();
        await SocialLogin.logout({ provider: "google" });
      } catch {
        // Already signed out of Google; nothing to do.
      }
    }
    setState({ status: "signedOut" });
  }, []);

  const deleteAccount = useCallback(async () => {
    try {
      await api("/api/mobile/account", { method: "DELETE" });
    } catch (err) {
      if (err instanceof ApiError && err.isOffline) return "No connection. Check your internet and try again.";
      if (err instanceof ApiError && err.code === "cancel_play_subscription_first") {
        return "You still have an active Google Play subscription. Cancel it in Google Play first (Account > Manage subscription), then delete your account so you are not charged again.";
      }
      return "Couldn't delete your account. Please try again.";
    }
    await clearLocalProgress(freeTest.id);
    await signOut();
    return null;
  }, [signOut]);

  const value = useMemo(() => ({ state, signIn, signOut, deleteAccount, refresh }), [state, signIn, signOut, deleteAccount, refresh]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside SessionProvider");
  return session;
}
