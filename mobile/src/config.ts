// Where the app talks to. `npm run local` points it at the website on this PC.
export const API_URL: string =
  import.meta.env.VITE_API_URL ?? "https://www.lifeinukmocks.co.uk";

// The website's Google "Web application" client ID (public, not a secret).
export const GOOGLE_WEB_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID ?? "";
