import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// The app reuses the website's screens from ../src. The two web-only imports
// they make are swapped for phone versions here.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: "next/link", replacement: path("./src/shims/next-link.tsx") },
      { find: "@/lib/progress-actions", replacement: path("./src/shims/progress-actions.ts") },
      { find: "@", replacement: path("../src") },
    ],
    // Shared files live outside this folder; make sure only one React is loaded.
    dedupe: ["react", "react-dom"],
  },
  server: { port: 5174, strictPort: true, fs: { allow: [path("..")] } },
});
