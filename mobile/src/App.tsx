import { useEffect, useRef, useState } from "react";
import { App as NativeApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { UserRound } from "lucide-react";
import logo from "./data/logo.svg";
import { navigate, onNavigate, type Screen } from "./navigation";
import { Account } from "./screens/Account";
import { Home } from "./screens/Home";
import { TestScreen } from "./screens/TestScreen";
import { SessionProvider, useSession } from "./session";

export function App() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  );
}

function Shell() {
  const { state } = useSession();
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const scroller = useRef<HTMLElement>(null);

  useEffect(() => onNavigate(setScreen), []);
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [screen]);

  // Android's back button: close a dialog, else go home, else leave the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = NativeApp.addListener("backButton", () => {
      const dialog = document.querySelector('[role="alertdialog"]');
      if (dialog) {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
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

  return (
    <div className="flex h-full flex-col pb-[env(safe-area-inset-bottom)]">
      <header className="band shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center justify-between px-4">
          <button type="button" onClick={() => navigate({ name: "home" })} aria-label="Home">
            <img src={logo} alt="Life in UK Mocks" className="h-8" />
          </button>
          {state.status === "signedIn" && (
            <button
              type="button"
              onClick={() => navigate({ name: "account" })}
              aria-label="Account"
              className="flex size-11 items-center justify-center rounded-btn"
            >
              <UserRound size={22} />
            </button>
          )}
        </div>
      </header>

      <main ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {screen.name === "home" && <Home />}
        {screen.name === "account" && <Account />}
        {screen.name === "test" && <TestScreen id={screen.id} />}
      </main>
    </div>
  );
}
