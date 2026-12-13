import React from "react"; import { createRoot } from "react-dom/client"; import App from "./App.jsx";
import "./Light.css";
import "./Native.css";
 createRoot(document.getElementById("root")).render(<App/>);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      let lastCheck = Date.now();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible" || !navigator.onLine || Date.now() - lastCheck < 60000) return;
        lastCheck = Date.now();
        registration.update().catch(() => {});
      });
    } catch (error) {
      console.warn("Nie udało się zapisać aplikacji offline", error);
    }
  });
}
