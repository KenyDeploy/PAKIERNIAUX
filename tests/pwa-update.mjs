import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { once } from "node:events";

const roots = process.argv.slice(2).map(value => resolve(value));
assert.equal(roots.length,2,"Podaj katalogi dwóch rzeczywistych buildów: poprzedni i obecny.");
const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
let root = roots[0];
const server = createServer(async (request,response) => {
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
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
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
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting));
  assert.equal(await page.getByLabel("Ciężar serii 1",{exact:true}).inputValue(),"42,5");
  assert.equal(await page.getByRole("heading",{level:1}).count(),1);
  // A real unload allows the new worker to activate; the persisted draft must move with it.
  await page.close();
  const next = await context.newPage();
  await next.goto(url);
  await next.getByRole("button",{name:"Wznów rozpoczęty trening",exact:true}).click();
  assert.equal(await next.getByLabel("Ciężar serii 1",{exact:true}).inputValue(),"42,5");
  const restored = await next.evaluate(key => JSON.parse(localStorage.getItem(key)).data.activeSession,key);
  assert.equal(restored.id,started.id);
  assert.equal(restored.exercises[0].sets[0].reps,"9");
  await next.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await next.reload();
  await next.getByRole("button",{name:"Wznów rozpoczęty trening",exact:true}).click();
  assert.equal(await next.getByLabel("Ciężar serii 1",{exact:true}).inputValue(),"42,5");
  console.log("PASS: aktualizacja PWA czeka podczas otwartej sesji; po przeładowaniu i offline ten sam szkic jest dostępny.");
} finally {
  await browser.close();
  server.close();
}

