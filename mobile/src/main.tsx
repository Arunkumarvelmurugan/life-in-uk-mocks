import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/figtree";
import "@fontsource-variable/source-serif-4";
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import "./app.css";
import { App } from "./App";

// Follow the phone's light/dark setting.
const dark = window.matchMedia("(prefers-color-scheme: dark)");
const applyTheme = () => document.documentElement.classList.toggle("dark", dark.matches);
dark.addEventListener("change", applyTheme);
applyTheme();

// Both system bars are navy, so they need light icons ("Dark" style).
if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: SystemBarsStyle.Dark });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
