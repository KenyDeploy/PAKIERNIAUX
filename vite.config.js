import { readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const { version: releaseVersion } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

function offlineShell() {
  return {
    name: "pakiernia-offline-shell",
    apply: "build",
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).filter(name => /\.(js|css)$/.test(name)).map(name => "/" + name);
      const photos = ["/dumbbells.webp", "/exercise-photos-v1.webp", ...Array.from({length:11}, (_,i) => `/exercise-photos-v1-${i+2}.webp`)];
      photos.push(...["male-front", "male-back", "female-front", "female-back"].map(name => `/body-models/${name}.webp`));
      const version = releaseVersion + "|" + assets.join("|");
      this.emitFile({ type: "asset", fileName: "sw.js", source: `
const CACHE = "pakiernia-shell-" + ${JSON.stringify(version)};
const ASSETS = ${JSON.stringify(["/", "/index.html", "/icon.svg", "/manifest.webmanifest", ...photos, ...assets])};
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache =>
  cache.addAll(ASSETS.map(path => new Request(path, { cache: "reload" })))
)));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("pakiernia-shell-") && key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => matchShell("/index.html")));
  } else if (ASSETS.includes(url.pathname)) {
    // These are allowlisted public shell assets only. Servers may add Vary: Origin,
    // while precache fetches and module requests send different Origin headers.
    event.respondWith(matchShell(event.request).then(cached => cached || fetch(event.request)));
  }
});
async function matchShell(request) {
  const cache = await caches.open(CACHE);
  return cache.match(request, { ignoreVary: true });
}
` });
    },
  };
}
export default defineConfig(({ mode }) => {
  if (process.env.VERCEL_ENV === "production") {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
    let publicKey = key.startsWith("sb_publishable_");
    if (!publicKey && key.startsWith("ey")) {
      try {
        const claims = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"));
        publicKey = claims.role === "anon" && claims.ref === "tilajhubcuvibkwqxfpy";
      } catch { /* Invalid legacy public key. */ }
    }
    if (env.VITE_SUPABASE_URL?.replace(/\/$/, "") !== "https://tilajhubcuvibkwqxfpy.supabase.co" || !publicKey) {
      throw new Error("Pakiernia production requires the existing Supabase URL and a public client key.");
    }
  }
  return {
    plugins: [react(), offlineShell()],
    ...(process.env.VERCEL_ENV === "preview" ? { define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(""),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(""),
    } } : {}),
  };
});

