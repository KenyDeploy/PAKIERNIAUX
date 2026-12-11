import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const engine = process.env.BROWSER_ENGINE || "chromium";
const browser = await (engine === "webkit" ? webkit : chromium).launch({ executablePath: engine === "chromium" ? process.env.CHROMIUM_PATH : undefined });
const url = process.env.APP_URL || "http://127.0.0.1:4184/";
const out = process.env.CAPTURE_DIR;
const baseline = process.env.BASELINE === "1";
const key = "pakiernia.v2.local";
if (out) await mkdir(out, { recursive: true });

try {
  for (const [width, height] of baseline ? [[390,844]] : [[320,740],[375,812],[390,844],[430,932]]) {
    const context = await browser.newContext({ viewport: { width,height }, isMobile: true, hasTouch: true, locale: "pl-PL", timezoneId: "Europe/Warsaw", reducedMotion: "reduce" });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
    const click = label => page.getByRole("button", { name: label, exact: true }).first().click();
    const snapshot = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).data, key);
    const save = index => page.getByRole("button", { name: "Zatwierdź serię " + index, exact: true });
    const shot = async name => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Horizontal overflow in " + name);
      if (out && [375,390].includes(width)) {
        await page.locator("img").evaluateAll(images => Promise.allSettled(images.filter(image => image.loading === "eager").map(image => image.decode())));
        await page.screenshot({path: join(out, width + "-" + name + ".png"), animations:"disabled"});
      }
    };
    await page.goto(url);
    await page.getByRole("navigation", { name: "Nawigacja główna" }).waitFor();
    await click("Rozpocznij trening");
    await page.evaluate(k => {
      const current = JSON.parse(localStorage.getItem(k));
      window.checkpointPlans = current.data.plans;
      current.data = {...current.data, activeSession: null, plans: [], workouts: [], completedDays: [], measurements: [], mealEntries: [], bodySetup: {status:"deferred"}};
      localStorage.setItem(k, JSON.stringify(current));
      sessionStorage.setItem("checkpointPlans",JSON.stringify(window.checkpointPlans));
    },key);
    await page.reload();
    await shot("01-dzis-pusty");
    await page.evaluate(k => {
      const current = JSON.parse(localStorage.getItem(k));
      const today = new Date();
      const date = [today.getFullYear(),today.getMonth()+1,today.getDate()].map(value => String(value).padStart(2,"0")).join("-");
      current.data.plans = JSON.parse(sessionStorage.getItem("checkpointPlans"));
      current.data.measurements = [{id:"check-weight",date,weight:81.7}];
      current.data.mealEntries = [{id:"check-meal",date,time:"12:00",name:"Posiłek testowy",kcal:670,protein:41,carbs:80,fat:18}];
      current.data.nutritionGoals = {kcal:2450};
      localStorage.setItem(k,JSON.stringify(current));
    },key);
    await page.reload();
    await click("Rozpocznij trening");
    await page.getByLabel("Ciężar serii 1",{exact:true}).fill("22,5");
    await page.getByLabel("Powtórzenia serii 1",{exact:true}).fill("8");
    await save(1).click();
    await click("Zakończ trening");
    await click("Zapisz trening");
    await click("Dziś");
    await shot("02-dzis-wypelniony");
    await click("Rozpocznij trening");
    if (baseline) {
      await shot("03-trening-pierwsza-seria");
      await context.close();
      continue;
    }
    await page.locator(".content").evaluate(el => {el.scrollTop = 0;});
    await shot("03-trening-pierwsza-seria");
    const saveBounds = await save(1).boundingBox();
    const dock = await page.locator(".workout-action-dock").boundingBox();
    if (width >= 375) assert.ok(saveBounds.y >= 0 && saveBounds.y + saveBounds.height <= dock.y, "First Save is below the dock at " + width + ": " + JSON.stringify([saveBounds,dock]));
    await click("Powiększ zdjęcie ćwiczenia");
    await click("Zamknij zdjęcie");
    await page.getByLabel("Ciężar serii 1",{exact:true}).fill("25");
    await page.getByLabel("Powtórzenia serii 1",{exact:true}).fill("9");
    await save(1).click();
    assert.equal((await snapshot()).activeSession.exercises[0].sets[0].weight, "25");
    await shot("04-po-zapisie-przerwa");
    await click("Dodaj serię");
    assert.equal(await page.getByLabel("Ciężar serii 2",{exact:true}).inputValue(),"25");
    await shot("05-kolejna-seria");
    await page.getByLabel("Ciężar serii 2",{exact:true}).focus();
    await page.setViewportSize({width,height:430});
    await save(2).scrollIntoViewIfNeeded();
    assert.ok(await save(2).evaluate(el => {const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
    await shot("07-klawiatura-symulacja");
    await page.locator(":focus").evaluate(el => el.blur());
    await page.setViewportSize({width,height});
    await click("Ćwiczenia w sesji");
    await page.getByRole("dialog",{name:"Ćwiczenia w sesji"}).locator(".session-exercise-picker button").last().click();
    await page.locator(".content").evaluate(el => {el.scrollTop = 0;});
    assert.equal(await page.locator(".workout-next").count(),0);
    await shot("06-ostatnie-cwiczenie");
    await click("Minimalizuj trening");
    await click("Wznów rozpoczęty trening");
    assert.ok((await snapshot()).activeSession.index > 0);
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(engine, width, height, "OK");
  }
} finally {
  await browser.close();
}
