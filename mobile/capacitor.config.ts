import type { CapacitorConfig } from "@capacitor/cli";

// `npm run local` sets CAP_LOCAL so the debug app may talk to the website on this PC over http.
const local = process.env.CAP_LOCAL === "1";

const config: CapacitorConfig = {
  // Permanent once published to either store.
  appId: "uk.co.lifeinukmocks.app",
  appName: "Life in UK Mocks",
  webDir: "dist",
  backgroundColor: "#0b1f3a",
  server: local ? { cleartext: true } : undefined,
  plugins: {
    // Requests go through the phone's own networking: no browser CORS rules to open up on the website.
    CapacitorHttp: { enabled: true },
    // Flat white crest for the status bar (made by scripts/make-icons.mjs).
    LocalNotifications: { smallIcon: "ic_stat_icon", iconColor: "#0b1f3a" },
  },
};

export default config;
