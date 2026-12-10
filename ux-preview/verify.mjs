import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { exercisePhotoStyle } from "../src/exercisePhotos.js";
import { completeSession, createSession } from "../src/training.js";
import { baselineFixture, library, planFixtures, workoutFixtures } from "./demo.js";

const engine = process.env.BROWSER_ENGINE || "chromium";
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const executablePath = engine === "chromium" ? process.env.CHROMIUM_PATH : undefined;
const beforeURL = "http://127.0.0.1:4180/";
const demoURL = "http://127.0.0.1:4182/";
const output = process.env.CAPTURE_DIR;
const capture = Boolean(output && engine === "chromium");
if (capture) for (const folder of ["przed", "podglad"]) await mkdir(join(output, folder), { recursive: true });
const browser = await playwright[engine].launch({ headless: true, executablePath });
const log = { engine, screenshots: [], timings: {}, issues: {}, resources: {} };

async function screenshot(page, group, file, fullPage = false) {
  if (!capture) return;
  await page.screenshot({ path: join(output, group, `${file}.png`), fullPage, animations: "disabled" });
  log.screenshots.push(`${group}/${file}.png`);
}

async function timing(page) {
  return page.evaluate(async () => {
    await new Promise(resolve => setTimeout(resolve, 750));
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource").filter(record => record.name.startsWith(location.origin));
    return {
      dclMs: navigation ? Math.round(navigation.domContentLoadedEventEnd) : null,
      loadMs: navigation ? Math.round(navigation.loadEventEnd) : null,
      fcpMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0) || null,
      localRequests: resources.length + 1,
      transferredBytes: resources.reduce((sum, record) => sum + (record.transferSize || 0), navigation?.transferSize || 0),
    };
  });
}

async function checkOverflow(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `Horizontal overflow at ${(await page.viewportSize()).width}: ${await page.title()}`);
}

const contextOptions = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: "Europe/Warsaw", locale: "pl-PL" };

try {
  const baseline = await browser.newContext({ ...contextOptions, serviceWorkers: "block" });
  const external = new Set();
  await baseline.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(beforeURL).origin) return route.continue();
    external.add(url.hostname);
    return route.abort();
  });
  await baseline.addInitScript(fixture => {
    if (!localStorage.getItem("pakiernia.v2.local"))
      localStorage.setItem("pakiernia.v2.local", JSON.stringify({ data: fixture }));
  }, baselineFixture);
  const before = await baseline.newPage();
  await before.goto(beforeURL);
  const mainNav = before.locator(".bottom-nav");
  await mainNav.getByRole("button", { name: "Pulpit", exact: true }).waitFor();
  log.timings.before = await timing(before);
  await screenshot(before, "przed", "01-pulpit");
  await mainNav.getByRole("button", { name: "Plany", exact: true }).click();
  await screenshot(before, "przed", "02-plany");
  await mainNav.getByRole("button", { name: "Baza", exact: true }).click();
  await screenshot(before, "przed", "03-katalog");
  await mainNav.getByRole("button", { name: "Historia", exact: true }).click();
  assert.equal(await before.getByTestId("history-training-count").innerText(), "5");
  await screenshot(before, "przed", "04-historia");
  await mainNav.getByRole("button", { name: "Pomiary", exact: true }).click();
  await screenshot(before, "przed", "05-pomiary");
  await mainNav.getByRole("button", { name: "Pulpit", exact: true }).click();
  await before.locator(".dashboard-start").click();
  await screenshot(before, "przed", "06-aktywny");
  await baseline.close();
  log.issues.baselineExternal = [...external];

  const reproduction = createSession({ ...planFixtures[0], exercises: [1] }, library, []);
  function longSessionResult(id, durationMinutes) {
    const end = new Date("2026-12-10T10:00:00+01:00").getTime();
    const fixture = { ...reproduction, id, startedAt: end - durationMinutes * 60_000 };
    fixture.exercises = fixture.exercises.map(exercise => ({ ...exercise, sets: [{ id, weight: 20, reps: 12, completed: true }] }));
    return completeSession(fixture, end);
  }
  const durations = [longSessionResult("long", 33887), longSessionResult("short", 1)];
  assert.equal(durations[0].durationSeconds, 2033220);
  assert.equal(Math.round((durations[0].durationSeconds + durations[1].durationSeconds) / 120), 16944);
  log.issues.duration = { savedMinutes: 33887, resultingAverageMinutes: 16944 };
  const reproContext = await browser.newContext({ ...contextOptions, serviceWorkers: "block" });
  await reproContext.route("**/*", route => route.request().url().startsWith(beforeURL) ? route.continue() : route.abort());
  await reproContext.addInitScript(fixture => localStorage.setItem("pakiernia.v2.local", JSON.stringify({ data: fixture })),
    { ...baselineFixture, workouts: durations, activeSession: reproduction });
  const repro = await reproContext.newPage();
  await repro.goto(beforeURL);
  await repro.locator(".dashboard-start").click();
  await repro.getByText("1 · 100%", { exact: false }).first().waitFor();
  log.issues.oneExerciseBeforeSave = "1/1 · 100%";
  await reproContext.close();

  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const errors = [];
  const externalPreview = [];
  await context.route("**/*", route => {
    const url = route.request().url();
    if (url.startsWith(demoURL) || url.startsWith("blob:")) return route.continue();
    externalPreview.push(url);
    return route.abort();
  });
  page.on("pageerror", error => errors.push(error.message));
  const click = name => page.getByRole("button", { name, exact: true }).first().click();
  const nav = name => page.getByRole("navigation", { name: "Nawigacja główna" }).getByRole("button", { name, exact: true }).click();
  const close = () => page.getByRole("dialog").getByRole("button", { name: "Zamknij", exact: true }).click();
  const captureDemo = (name, fullPage) => screenshot(page, "podglad", name, fullPage);
  await page.goto(demoURL);
  await page.getByRole("heading", { name: "Twój dzień", exact: true }).waitFor();
  log.timings.preview = await timing(page);
  await captureDemo("01-dzis-ice");
  await nav("Trening");
  await captureDemo("02-moje-plany");
  await click("Edytuj");
  await page.getByRole("dialog").getByRole("heading", { name: "Edytuj plan" }).waitFor();
  await captureDemo("03-edytor-planu");
  await close();
  await click("Import z GPT");
  await click("Sprawdź dopasowanie");
  await page.getByRole("dialog").locator(".photo img").first().evaluate(img => img.decode());
  await captureDemo("04-import-planu");
  await close();
  await click("Ćwiczenia");
  assert.equal(await page.locator(".exercise-entry").count(), 72);
  assert.equal(await page.locator(".exercise-entry .atlas-photo").count(), 72);
  await page.locator(".exercise-entry img").evaluateAll(async images => Promise.all(images.slice(0, 9).map(async img => {
    img.loading = "eager";
    await img.decode();
  })));
  await captureDemo("05-katalog");
  await page.getByLabel("Szukaj ćwiczenia").fill("Wyciskanie hantli na skosie");
  await page.locator(".exercise-select").first().click();
  await page.getByRole("dialog").locator(".photo img").evaluate(img => img.decode());
  await captureDemo("06-szczegoly-cwiczenia");
  await close();
  await click("Historia");
  assert.equal(await page.locator(".history-entry").count(), 5);
  await captureDemo("07-historia");
  await click("Ręczne");
  assert.equal(await page.locator(".history-entry").count(), 2);
  await nav("Dziś");
  await click("Rozpocznij trening");
  const progress = page.getByRole("progressbar", { name: "Wykonane serie względem celu" });
  assert.equal(await progress.getAttribute("aria-valuenow"), "0");
  await page.locator(".compact-photo img").evaluate(img => img.decode());
  await captureDemo("08-aktywny-kompakt");
  await click("Opcje treningu");
  await click("Duże");
  await close();
  await page.locator(".featured-photo img").evaluate(img => img.decode());
  const primary = page.getByRole("button", { name: "Zapisz serię 1", exact: true });
  assert.ok(await primary.evaluate(button => {
    const r = button.getBoundingClientRect(); return r.bottom < innerHeight - 55 && button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }), "Main save must be visible with a large photo");
  await captureDemo("09-aktywny-duze");
  await click("Opcje treningu");
  await click("Ukryte");
  await close();
  assert.equal(await page.locator(".exercise-title .photo").count(), 0);
  await click("Powiększ zdjęcie ćwiczenia");
  await page.getByRole("dialog").locator("img").evaluate(img => img.decode());
  await close();
  await click("Opcje treningu");
  await click("Kompaktowe");
  await close();
  await primary.click();
  assert.equal(await progress.getAttribute("aria-valuenow"), "1");
  await page.getByText("Przerwa", { exact: true }).waitFor();
  await click("Dodaj serię");
  assert.equal(await page.getByLabel("Ciężar (kg)", { exact: true }).inputValue(), "22.5");
  await captureDemo("10-aktywny-przerwa");
  await click("Minimalizuj trening");
  await nav("Jedzenie");
  await page.getByRole("button", { name: /Wznów trening/ }).click();
  assert.equal(await progress.getAttribute("aria-valuenow"), "1");
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 360 });
    const field = page.getByLabel("Ciężar (kg)", { exact: true });
    await field.focus();
    await page.getByRole("button", { name: "Zapisz serię 2" }).scrollIntoViewIfNeeded();
    assert.ok(await page.getByRole("button", { name: "Zapisz serię 2" }).evaluate(button => {
      const r = button.getBoundingClientRect();
      return r.height >= 44 && button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }));
    await checkOverflow(page);
  }
  await page.setViewportSize(contextOptions.viewport);
  await click("Minimalizuj trening");
  await nav("Progres");
  await captureDemo("11-sila");
  await click("Sylwetka");
  await captureDemo("12-pomiary");
  await click("Model");
  for (const model of ["Męska", "Kobieca"]) {
    await click(model);
    for (const side of ["Przód", "Tył"]) {
      await click(side);
      await page.getByTestId("body-illustration").locator("img").evaluate(img => img.decode());
      assert.ok(await page.locator(".body-hotspot").count() > 0);
      await captureDemo(`13-model-${model === "Męska" ? "meski" : "kobiecy"}-${side === "Przód" ? "przod" : "tyl"}`);
    }
  }
  await click("Zdjęcia");
  await captureDemo("14-zdjecia-porownanie");
  await click("Dodaj zdjęcia progresu");
  const synthetic = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZsAAAAASUVORK5CYII=', "base64");
  await page.getByLabel("Przód", { exact: true }).setInputFiles({ name: "demonstracja.png", mimeType: "image/png", buffer: synthetic });
  await click("Dodaj do porównania");
  await page.locator(".comparison-photo img").evaluate(img => img.decode());
  await click("Regularność");
  await captureDemo("15-regularnosc");
  await nav("Jedzenie");
  await captureDemo("16-jedzenie");
  await click("Dodaj posiłek");
  await page.getByLabel("Nazwa posiłku").fill("Wpis testowy bez makro");
  await page.getByLabel("Kalorie (kcal)").fill("200");
  await click("Zapisz posiłek");
  assert.equal(await page.getByText("Dane niepełne", { exact: true }).count(), 3);
  await click("Ulubione");
  await click("Dodaj porcję: Owsianka proteinowa");
  await click("1,5");
  await page.getByText("780 kcal", { exact: true }).waitFor();
  await captureDemo("17-ulubione-porcja");
  await click("Dodaj do dziennika");
  await nav("Raporty");
  await captureDemo("18-raport-czesciowy");
  await click("Końcowy");
  assert.match(await page.locator("pre.report").innerText(), /końcowy/);
  const download = page.waitForEvent("download");
  await click("JSON");
  assert.equal((await download).suggestedFilename(), "pakiernia-demo.json");
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    for (const tab of ["Dziś", "Trening", "Jedzenie", "Progres", "Raporty"]) {
      await nav(tab);
      await checkOverflow(page);
    }
  }
  await page.setViewportSize(contextOptions.viewport);
  await nav("Dziś");
  for (const [name, hex, file] of [["Ice Blue", "#70B5FF", "ice"], ["Emerald", "#4DDDB0", "emerald"], ["Electric Lime · propozycja", "#CEFA38", "lime"],
    ["Electric Lime", "#C9FF31"], ["Neon Magenta", "#F43CB6"], ["Electric Blue", "#4EA5FF"], ["Cyber Violet", "#A879FF"],
    ["Solar Orange", "#FF9B42"], ["Arctic Teal", "#34DDBB"], ["Classic Mono", "#F2F2F2"]]) {
    await click("Ustawienia"); await click(name); await close();
    for (const tab of ["Dziś", "Trening", "Jedzenie", "Progres", "Raporty"]) {
      await nav(tab);
      assert.equal(await page.locator(".demo-shell").evaluate(el => getComputedStyle(el).getPropertyValue("--accent").trim()), hex);
      await checkOverflow(page);
      if (file && ["Dziś", "Raporty"].includes(tab)) await captureDemo(`19-${tab === "Dziś" ? "dzis" : "raporty"}-${file}`);
    }
  }
  await click("Ustawienia");
  await captureDemo("20-ustawienia-motywy");
  await close();
  const mapping = library.map(exercise => {
    const { backgroundImage, backgroundPosition } = exercisePhotoStyle(exercise);
    const file = backgroundImage.slice(6, -2);
    const [column, row] = backgroundPosition.split(" ").map(parseFloat);
    return { id: exercise.id, name: exercise.name, file, column: 1 + column / 100, row: 1 + row / 50 };
  });
  assert.equal(new Set(mapping.map(item => item.id)).size, 72);
  assert.equal(new Set(mapping.map(item => `${item.file}:${item.column}:${item.row}`)).size, 72);
  const atlases = [...new Set(mapping.map(item => item.file))];
  assert.equal(atlases.length, 12);
  const hashes = {};
  for (const [index, file] of atlases.entries()) {
    const local = await readFile(new URL(`../public/${file}`, import.meta.url));
    const decoded = await page.evaluate(async url => {
      const image = new Image(); image.src = url; await image.decode(); return [image.naturalWidth, image.naturalHeight];
    }, `/${file}`);
    assert.ok(decoded[0] > 0 && decoded[1] > 0);
    const source = JSON.parse(await readFile(new URL(`../photo-sources/atlas-${index + 1}.json`, import.meta.url), "utf8"));
    const actual = mapping.filter(item => item.file === file);
    assert.deepEqual(actual.map(item => [item.id, item.name]), source.exercises.map(item => [item.id, item.name]));
    const served = await page.request.get(new URL(file, demoURL).href);
    assert.deepEqual(await served.body(), local);
    hashes[file] = { sha256: createHash("sha256").update(local).digest("hex"), bytes: local.length, decoded };
  }
  log.resources = { exercises: mapping.length, atlases: Object.keys(hashes).length, totalAtlasBytes: Object.values(hashes).reduce((sum, item) => sum + item.bytes, 0) };
  if (capture) {
    const mapPath = process.env.MAP_PATH || join(output, "..", "MAPA_ZDJEC.md");
    const table = ["# Zdjęcia ćwiczeń", "", "Mapowanie z aktualnego main i identycznych zasobów podglądu. Kolumny i wiersze są numerowane od 1. Chrome i WebKit dekodują oryginalne atlasy. Źródła przypisań są w katalogu `photo-sources/`.", "",
      "| ID | Ćwiczenie | Atlas | Kolumna | Wiersz |", "|---|---|---|---|---|",
      ...mapping.map(item => `| ${item.id} | ${item.name} | ${item.file} | ${item.column} | ${item.row} |`),
      "", "| Atlas | Wymiary | SHA-256 |", "|---|---|---|",
      ...Object.entries(hashes).map(([name, item]) => `| ${name} | ${item.decoded.join(" × ")} | \`${item.sha256}\` |`)].join("\n");
    await writeFile(mapPath, table + "\n");
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(externalPreview, []);
  await context.close();
  console.log(JSON.stringify(log, null, 2));
} finally {
  await browser.close();
}
