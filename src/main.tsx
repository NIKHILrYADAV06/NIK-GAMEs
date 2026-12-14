import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

// Optional self-hosted relay override, e.g. /?relay=wss://my-broker.example/mqtt
if (typeof window !== "undefined") {
  const relay = new URLSearchParams(window.location.search).get("relay");
  if (relay && /^wss?:\/\//.test(relay)) {
    (window as unknown as { __NIK_RACE_RELAY__: string }).__NIK_RACE_RELAY__ = relay;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Offline shell: cache the single-file build so the game opens with no connection.
const isProduction =
  (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD === true;

if (isProduction && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // Offline caching is a bonus; never block the game on it.
    });
  });
}
