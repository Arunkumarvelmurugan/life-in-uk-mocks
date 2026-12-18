import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { ApiError, api, clearToken, getToken, onUnauthorized, setToken } from "./api";
import { GOOGLE_WEB_CLIENT_ID } from "./config";
import { freeTest } from "./free-test";
import { clearLocalProgress, getLocalProgress } from "./local-progress";
import { clearMemberData } from "./offline";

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
}

type State =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; user: AppUser; plan: string; hasAccess: boolean };

interface Session {
  state: State;
  /** Resolves with an error message to show, or null on success or when the user simply backed out. */
  signIn: () => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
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
      const me = await api<{ user: AppUser; plan: string; hasAccess: boolean }>("/api/mobile/me");
      await Preferences.set({ key: USER_KEY, value: JSON.stringify(me) });
      setState({ status: "signedIn", ...me });
    } catch (err) {
      if (err instanceof ApiError && err.isOffline) {
        // No connection: stay signed in with what we last knew.
        const cached = (await Preferences.get({ key: USER_KEY })).value;
        if (cached) {
          const saved = JSON.parse(cached);
          // Older versions saved only the user; the plan is then unknown until we are online.
          const { user = saved, plan = "free", hasAccess = false } = saved;
          return setState({ status: "signedIn", user, plan, hasAccess });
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
      await Preferences.set({ key: USER_KEY, value: JSON.stringify({ user, plan, hasAccess }) });
      await moveLocalProgress();
      setState({ status: "signedIn", user: response.user, plan: response.plan, hasAccess: response.hasAccess });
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
      return "Couldn't delete your account. Please try again.";
    }
    await clearLocalProgress(freeTest.id);
    await signOut();
    return null;
  }, [signOut]);

  const value = useMemo(() => ({ state, signIn, signOut, deleteAccount }), [state, signIn, signOut, deleteAccount]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside SessionProvider");
  return session;
}
