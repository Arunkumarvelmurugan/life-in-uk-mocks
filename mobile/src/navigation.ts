// A handful of screens don't need a router yet.
export type Screen =
  | { name: "home" }
  | { name: "account" }
  | { name: "test"; id: number }
  | { name: "upgrade" }
  | { name: "tips" }
  | { name: "tipCategory"; slug: string };

/** Which bottom tab a screen belongs to. */
export type Tab = "tests" | "tips" | "account";

export function tabOf(screen: Screen): Tab {
  if (screen.name === "tips" || screen.name === "tipCategory") return "tips";
  if (screen.name === "account") return "account";
  return "tests";
}

const listeners = new Set<(screen: Screen) => void>();

export function navigate(screen: Screen) {
  listeners.forEach((listener) => listener(screen));
}

export function onNavigate(listener: (screen: Screen) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
