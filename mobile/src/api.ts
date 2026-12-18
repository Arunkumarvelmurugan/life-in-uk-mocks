import { Preferences } from "@capacitor/preferences";
import { API_URL } from "./config";

// The app token is kept in the app's private storage.
// TODO(stage 4): move to the Android Keystore / iOS Keychain.
const TOKEN_KEY = "auth:token";

export const getToken = async () => (await Preferences.get({ key: TOKEN_KEY })).value;
export const setToken = (token: string) => Preferences.set({ key: TOKEN_KEY, value: token });
export const clearToken = () => Preferences.remove({ key: TOKEN_KEY });

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string
  ) {
    super(`${status} ${code}`);
  }
  /** 0 means the request never reached the server. */
  get isOffline() {
    return this.status === 0;
  }
}

const unauthorizedListeners = new Set<() => void>();
/** Called when the server says our token is no longer good (expired, or the account was deleted). */
export function onUnauthorized(listener: () => void) {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export async function api<T>(
  path: string,
  { method = "GET", body, signedIn = true }: { method?: string; body?: unknown; signedIn?: boolean } = {}
): Promise<T> {
  const token = signedIn ? await getToken() : null;
  if (signedIn && !token) throw new ApiError(401, "unauthorized");

  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "network");
  }

  if (res.status === 401 && signedIn) {
    await clearToken();
    unauthorizedListeners.forEach((listener) => listener());
  }
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new ApiError(res.status, json?.error ?? "error");
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
