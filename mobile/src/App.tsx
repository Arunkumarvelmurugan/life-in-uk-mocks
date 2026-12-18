import { useEffect, useRef, useState } from "react";
import { App as NativeApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Lightbulb, ListChecks, UserRound, WifiOff, type LucideIcon } from "lucide-react";
import logo from "./data/logo.svg";
import { navigate, onNavigate, tabOf, type Screen, type Tab } from "./navigation";
import { flushQueue } from "./offline";
import { restoreReminder } from "./reminders";
import { Upgrade } from "./screens/Upgrade";
import { Account } from "./screens/Account";
import { Home } from "./screens/Home";
import { TestScreen } from "./screens/TestScreen";
import { TipCategory, Tips } from "./screens/Tips";
import { SessionProvider, useSession } from "./session";

export function App() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  );
}

const TABS: { tab: Tab; label: string; icon: LucideIcon; screen: Screen }[] = [
  { tab: "tests", label: "Tests", icon: ListChecks, screen: { name: "home" } },
  { tab: "tips", label: "Memory Tips", icon: Lightbulb, screen: { name: "tips" } },
  { tab: "account", label: "Account", icon: UserRound, screen: { name: "account" } },
];

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}

function Shell() {
  const { state } = useSession();
  const online = useOnline();
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const scroller = useRef<HTMLElement>(null);

  useEffect(() => onNavigate(setScreen), []);
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [screen]);
  useEffect(() => {
    restoreReminder().catch(() => undefined);
  }, []);

  // Send answers saved while offline: at start-up, when the connection returns, and when the app is reopened.
  const signedIn = state.status === "signedIn";
  useEffect(() => {
    if (!signedIn) return;
    const send = () => void flushQueue();
    send();
    window.addEventListener("online", send);
    const resume = Capacitor.isNativePlatform()
      ? NativeApp.addListener("appStateChange", ({ isActive }) => isActive && send())
      : null;
    return () => {
      window.removeEventListener("online", send);
      resume?.then((h) => h.remove());
    };
  }, [signedIn]);

  // Android's back button: close a dialog, else step back, else leave the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = NativeApp.addListener("backButton", () => {
      const dialog = document.querySelector('[role="alertdialog"]');
      if (dialog) {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      } else if (screen.name === "tipCategory") {
        navigate({ name: "tips" });
      } else if (screen.name !== "home") {
        navigate({ name: "home" });
      } else {
        NativeApp.exitApp();
      }
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, [screen]);

  const current = tabOf(screen);

  return (
    <div className="flex h-full flex-col">
      <header className="band shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center px-4">
          <button type="button" onClick={() => navigate({ name: "home" })} aria-label="Home">
            <img src={logo} alt="Life in UK Mocks" className="h-8" />
          </button>
        </div>
      </header>

      {!online && (
        <p role="status" className="flex shrink-0 items-center gap-2 bg-muted px-4 py-2 text-sm text-muted-foreground">
          <WifiOff size={16} aria-hidden="true" className="shrink-0" />
          You&apos;re offline.{signedIn ? " Answers are saved on this phone and sent later." : ""}
        </p>
      )}

      <main ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {screen.name === "home" && <Home />}
        {screen.name === "account" && <Account />}
        {screen.name === "upgrade" && <Upgrade />}
        {screen.name === "test" && <TestScreen id={screen.id} />}
        {screen.name === "tips" && <Tips />}
        {screen.name === "tipCategory" && <TipCategory slug={screen.slug} />}
      </main>

      <nav aria-label="Main" className="shrink-0 border-t border-card-border bg-background pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-3">
          {TABS.map(({ tab, label, icon: Icon, screen: target }) => (
            <li key={tab}>
              <button
                type="button"
                aria-current={current === tab ? "page" : undefined}
                onClick={() => navigate(target)}
                className={`flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                  current === tab ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <Icon size={22} aria-hidden="true" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
