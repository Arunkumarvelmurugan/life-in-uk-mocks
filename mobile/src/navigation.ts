// A handful of screens don't need a router yet.
export type Screen = { name: "home" } | { name: "account" } | { name: "test"; id: number };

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
