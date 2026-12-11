import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const engine = process.env.BROWSER_ENGINE || "chromium";
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await playwright[engine].launch({ headless:true, executablePath:engine === "chromium" ? process.env.CHROMIUM_PATH : undefined });
const shots = process.env.CAPTURE_DIR;
if (shots) await mkdir(shots,{recursive:true});
const viewport = { width:390, height:844 };
const url = process.env.APP_URL || "http://127.0.0.1:4180/";
const origins = new Set([new URL(url).origin]);

try {
  const context = await browser.newContext({ viewport,isMobile:true,hasTouch:true,locale:"pl-PL",timezoneId:"Europe/Warsaw",acceptDownloads:true });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  const errors = [], external = [];
  page.on("pageerror",error => errors.push(error.message));
  page.on("request",request => {
    const target = new URL(request.url());
    if (["http:","https:"].includes(target.protocol) && !origins.has(target.origin)) external.push(target.origin);
  });
  const nav = title => page.getByRole("navigation",{name:"Nawigacja główna"}).getByRole("button",{name:title,exact:true}).click();
  const button = title => page.getByRole("button",{name:title,exact:true}).first();
  const click = title => button(title).click();
  const sub = (group,title) => page.getByRole("group",{name:group,exact:true}).getByRole("button",{name:title,exact:true}).click();
  const dialog = () => page.getByRole("dialog");
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("pakiernia.v2.local") || "{}").data);
  const screen = async name => {
    if (shots) await page.screenshot({path:join(shots,`${name}.png`),animations:"disabled"});
  };
  await page.goto(url);
  assert.equal(await page.locator(".app-shell").evaluate(el=>getComputedStyle(el).getPropertyValue("--accent").trim()),"#25DCC6");
  await screen("01-dzis");
  await nav("Trening");
  await click("Import z GPT");
  await dialog().getByLabel("Plan tekstowy lub JSON").fill('{"version":1,"name":"Plan regresji","exercises":[{"id":1,"sets":3,"reps":"8-12","rest":90},{"name":"lat pulldown","sets":2,"reps":10,"rest":0}]}');
  await click("Sprawdź dopasowanie");
  assert.equal(await dialog().locator(".p2-exercise-thumb img").count(),2);
  await screen("04-import");
  await click("Zapisz nowy plan");
  const createdPlan = (await read()).plans.find(plan=>plan.name==="Plan regresji");
  assert.deepEqual(createdPlan.exercises,[1,2]);
  assert.equal(createdPlan.targets[1].repsMax,12);
  await sub("Widoki treningu","Ćwiczenia");
  assert.equal(await page.locator(".exercise-row").count(),72);
  assert.equal(await page.locator(".exercise-row .p2-exercise-thumb img").count(),72);
  const assets = await page.locator(".exercise-row .p2-exercise-thumb img").evaluateAll(images => [...new Set(images.map(el => el.src))]);
  assert.equal(assets.length,12);
  for (const asset of assets) assert.equal((await page.request.get(asset)).status(),200);
  await page.locator(".exercise-row img").first().evaluate(image=>image.decode());
  await screen("03-katalog");
  await click("Ulubione: Wyciskanie hantli na skosie");
  await sub("Zakres katalogu","Ulubione");
  assert.equal(await page.locator(".exercise-row").count(),1);
  await sub("Widoki treningu","Moje plany");
  await screen("02-plany");
  await page.locator(".plan-card").filter({hasText:"Plan regresji"}).getByRole("button",{name:"Rozpocznij",exact:true}).click();
  const progress = page.getByRole("progressbar",{name:"Wykonane serie względem celu"});
  assert.equal(await progress.getAttribute("aria-valuenow"),"0");
  await click("Powiększ zdjęcie ćwiczenia");
  assert.equal(await dialog().getByRole("img",{name:"Wyciskanie hantli na skosie"}).count(),1);
  await click("Zamknij zdjęcie");
  await page.getByLabel("Ciężar serii 1",{exact:true}).fill("20,5");
  await page.getByLabel("Powtórzenia serii 1",{exact:true}).fill("12");
  await page.locator(".p2-rir summary").first().click();
  await page.getByLabel("Powtórzenia w zapasie").fill("2");
  await click("Zatwierdź serię 1");
  assert.equal(await progress.getAttribute("aria-valuenow"),"1");
  assert.equal((await read()).activeSession.exercises[0].sets[0].rir,2);
  assert.equal(await page.getByLabel("Ciężar serii 2",{exact:true}).inputValue(),"20,5");
  await screen("05-aktywny");
  await click("Notatki");
  await dialog().getByLabel("Stała notatka do ćwiczenia").fill("Ustawienie testowe");
  await dialog().getByLabel("Notatka z wykonania ćwiczenia").fill("Notatka z ćwiczenia");
  await dialog().getByLabel("Notatka z treningu").fill("Sesja testowa");
  await click("Zapisz notatki");
  await page.reload();
  await click("Wznów rozpoczęty trening");
  assert.equal((await read()).exerciseNotes[1],"Ustawienie testowe");
  assert.equal(await page.getByLabel("Ciężar serii 2",{exact:true}).inputValue(),"20,5");
  for (const width of [320,375,390,430]) {
    await page.setViewportSize({width,height:360});
    const field = page.getByLabel("Ciężar serii 2",{exact:true});
    await field.focus();
    const action = button("Zatwierdź serię 2");
    await action.scrollIntoViewIfNeeded();
    assert.ok(await action.evaluate(el => {
      const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),`Viewport ${width} × 360 obscured the save action`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize(viewport);
  await page.getByRole("navigation",{name:"Nawigacja treningu"}).getByRole("button",{name:"Zakończ trening",exact:true}).click();
  await click("Zapisz trening");
  assert.equal((await read()).workouts[0].volume,246);
  assert.equal((await read()).workouts[0].exercises[0].sets.length,1);
  await click("Otwórz raport treningowy");
  await page.getByText("Pokaż treść raportu",{exact:true}).click();
  let report = await page.locator("pre.p2-report").innerText();
  assert.match(report,/RIR 2/);assert.match(report,/Sesja testowa/);
  await nav("Trening");
  await sub("Widoki treningu","Historia");
  await screen("06-historia");
  await page.locator(".history-options").first().click();
  await click("Edytuj trening");
  await dialog().getByLabel("Czas (sekundy)").fill("1800");
  await dialog().locator(".history-fields input").first().fill("30");
  await click("Zapisz zmiany");
  assert.equal((await read()).workouts[0].volume,360);
  assert.equal((await read()).workouts[0].durationSeconds,1800);
  await page.locator(".history-options").first().click();
  await click("Usuń wpis");await click("Potwierdź usunięcie");
  assert.equal((await read()).workouts.length,0);
  await page.getByText("Kosz (1)",{exact:true}).click();
  await click("Przywróć Plan regresji");
  assert.equal((await read()).workouts.length,1);
  await nav("Jedzenie");
  await click("Cele");
  await dialog().getByLabel("Kalorie (kcal)").fill("2400");
  await click("Zapisz cele");
  await click("Dodaj posiłek");
  await dialog().getByLabel("Nazwa",{exact:true}).fill("Owsianka testowa");
  await dialog().getByLabel("Kalorie (kcal)",{exact:true}).fill("520");
  await click("Zapisz posiłek");
  assert.equal(await page.getByText("Dane niepełne",{exact:true}).count(),3);
  await click("Opcje: Owsianka testowa");await click("Zapisz jako ulubiony");
  await sub("Widoki żywienia","Ulubione");
  await click("Dodaj porcję: Owsianka testowa");
  await sub("Typowe porcje","1,5");
  assert.match(await dialog().innerText(),/780 kcal/);
  await click("Dodaj do dziennika");
  assert.deepEqual((await read()).mealEntries.map(row=>row.kcal),[520,780]);
  await screen("07-jedzenie");
  await nav("Progres");await sub("Widoki progresu","Sylwetka");
  await click("+ Sama waga");
  await dialog().getByLabel("Masa ciała (kg)").fill("82,5");
  await click("Zapisz pomiar");
  assert.ok((await read()).measurements.length > 0);
  await screen("08-pomiary");
  const tab = name => page.getByRole("tab",{name,exact:true}).click();
  await tab("Model");
  await page.getByText("Zmień ilustrację",{exact:true}).click();
  for (const name of ["Mężczyzna","Kobieta"]) {
    await click(name);
    for (const side of ["Przód","Tył"]) {
      await click(side);
      await page.getByTestId("body-illustration").locator("img").evaluate(img=>img.decode());
    }
  }
  await screen("09-model");
  await tab("Zdjęcia");
  const photoFile = fileURLToPath(new URL("../public/body-models/male-front.webp",import.meta.url));
  for (const day of ["2026-11-28","2026-12-05"]) {
    await click("Dodaj zdjęcia");
    await dialog().getByLabel("Data zdjęć").fill(day);
    await dialog().getByLabel("Galeria · Przód").setInputFiles(photoFile);
    await click("Zapisz zdjęcia");
    await dialog().waitFor({state:"hidden"}).catch(async error => {
      throw new Error(await dialog().innerText(),{cause:error});
    });
  }
  assert.equal((await read()).progressPhotos.length,2);
  assert.ok((await read()).progressPhotos.every(photo=>photo.path.startsWith("local/") && !Object.values(photo).some(value => String(value).includes("base64"))));
  await page.reload();await nav("Progres");await sub("Widoki progresu","Sylwetka");await tab("Zdjęcia");
  await page.locator(".p2-progress-image img").nth(1).waitFor();
  assert.equal(await page.locator(".p2-progress-image img").count(),2);
  await screen("10-zdjecia");
  await click("Usuń");await click("Potwierdź usunięcie zdjęcia");
  assert.equal((await read()).progressPhotos.length,1);
  await nav("Raporty");await sub("Stan raportu","Końcowy");
  await page.getByText("Pokaż treść raportu",{exact:true}).click();
  report = await page.locator("pre.p2-report").innerText();
  assert.match(report,/Raport dzienny \(końcowy\)/);assert.match(report,/Owsianka testowa/);
  await page.getByText("Eksport i udostępnianie",{exact:true}).click();
  const download = page.waitForEvent("download");
  await click("JSON");
  assert.match((await download).suggestedFilename(),/pakiernia-day.*\.json/);
  await screen("11-raport");
  for (const width of [320,375,390,430]) {
    await page.setViewportSize({width,height:width===320 ? 568 : 844});
    for (const route of ["Dziś","Trening","Jedzenie","Progres","Raporty"]) {
      await nav(route);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),`Overflow ${route} at ${width}px`);
    }
  }
  await click("Ustawienia");await click("Emerald");await click("Zapisz motyw");
  await page.reload();
  assert.equal(await page.locator(".app-shell").evaluate(el=>getComputedStyle(el).getPropertyValue("--accent").trim()),"#4DDDB0");
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  console.log(`PASS ${engine}: 72 zdjęcia, import, trening/RIR, odświeżenie, historia/kosz, kcal i porcje, pomiary, zdjęcia IndexedDB, raport, motyw, 320/375/390/430 i krótki widok.`);
} finally {
  await browser.close();
}
