import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";

const roots = process.argv.slice(2).map(value => resolve(value));
assert.equal(roots.length,2,"Podaj katalogi dwóch rzeczywistych buildów: poprzedni i obecny.");
const releaseWorker = await readFile(join(roots[1],"sw.js"),"utf8");
const cacheVersion = releaseWorker.match(/const CACHE = "pakiernia-shell-" \+ "([^|]+)/)?.[1];
assert.match(cacheVersion || "",/^\d+\.\d+\.\d+$/);
const expectedCache = `pakiernia-shell-${cacheVersion}|`;
const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
let root = roots[0];
let networkAvailable = true;
const server = createServer(async (request,response) => {
  if (!networkAvailable) {
    request.socket.destroy();
    return;
  }
  const name = new URL(request.url,"http://127.0.0.1").pathname;
  const path = join(root,name === "/" ? "index.html" : name);
  try {
    const data = await readFile(path);
    response.writeHead(200,{"content-type":types[extname(path)] || "application/octet-stream","cache-control":"no-store"});
    response.end(data);
  } catch { response.writeHead(404); response.end(); }
});
server.listen(0,"127.0.0.1");
await once(server,"listening");
const url = "http://127.0.0.1:"+server.address().port+"/";
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const engine = process.env.BROWSER_ENGINE || "chromium";
const browser = await playwright[engine].launch(engine === "chromium" ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const key = "pakiernia.v2.local";

try {
  const page = await context.newPage();
  await page.goto(url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.getByRole("button",{name:"Rozpocznij trening",exact:true}).click();
  await page.getByLabel("Ciężar serii 1",{exact:true}).fill("42,5");
  await page.getByLabel("Powtórzenia serii 1",{exact:true}).fill("9");
  const started = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).data.activeSession,key);
  root = roots[1];
  await page.evaluate(async () => { const registration = await navigator.serviceWorker.ready; await registration.update(); });
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting))) break;
    await wait(100);
  }
  assert.equal(await page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting)), true);
  assert.equal(await page.getByLabel("Ciężar serii 1",{exact:true}).inputValue(),"42,5");
  assert.equal(await page.getByRole("heading",{level:1}).count(),1);
  // A real unload allows the new worker to activate; the persisted draft must move with it.
  await page.close();
  const next = await context.newPage();
  for (let attempt = 0; attempt < 4; attempt++) {
    await wait(300);
    await next.goto(url);
    const updated = await next.evaluate(async expected => {
      const registration = await navigator.serviceWorker.getRegistration();
      const shellCaches = (await caches.keys()).filter(name => name.startsWith("pakiernia-shell-"));
      return registration?.active?.state === "activated" && !registration.waiting &&
        shellCaches.length === 1 && shellCaches[0].startsWith(expected);
    },expectedCache);
    if (updated) break;
    assert.ok(attempt < 3, "The new worker must activate and clear the previous shell after the app closes.");
    // Releasing the client gives the waiting worker another chance to activate.
    await next.goto("about:blank");
  }
  await next.getByRole("button",{name:"Wznów rozpoczęty trening",exact:true}).click();
  assert.equal(await next.getByLabel("Ciężar serii 1",{exact:true}).inputValue(),"42,5");
  const restored = await next.evaluate(key => JSON.parse(localStorage.getItem(key)).data.activeSession,key);
  assert.equal(restored.id,started.id);
  assert.equal(restored.exercises[0].sets[0].reps,"9");
  await next.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  assert.equal(await next.evaluate(() => (navigator.serviceWorker.getRegistration()).then(registration => registration.updateViaCache)), "none");
  assert.equal(await next.evaluate(async expected => (await caches.keys()).filter(name => name.startsWith(expected)).length,expectedCache), 1);
  const onlineAppModule = await next.locator("script[type=module][src]").getAttribute("src");
  networkAvailable = false;
  await next.reload();
  assert.equal(await next.locator("script[type=module][src]").getAttribute("src"), onlineAppModule);
  await next.getByRole("button",{name:"Wznów rozpoczęty trening",exact:true}).click();
  assert.equal(await next.getByLabel("Ciężar serii 1",{exact:true}).inputValue(),"42,5");
  console.log("PASS: aktualizacja PWA czeka podczas otwartej sesji; po przeładowaniu i offline ten sam szkic jest dostępny.");
} finally {
  await browser.close();
  server.close();
}

