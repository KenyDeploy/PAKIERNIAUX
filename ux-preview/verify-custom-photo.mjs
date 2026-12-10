import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const name = "Testowe ćwiczenie ze zdjęciem";
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("http://127.0.0.1:4180/");
  const nav = label => page.locator(".bottom-nav").getByRole("button", { name: label, exact: true }).click();
  const form = label => page.getByRole("dialog", { name: label, exact: true });
  const fixture = file => fileURLToPath(new URL(`../public/${file}`, import.meta.url));
  const saved = () => page.evaluate(label => JSON.parse(localStorage.getItem("pakiernia.v2.local")).data.exercises.find(item => item.name === label), name);
  const row = () => page.getByRole("button", { name: `Szczegóły: ${name}`, exact: true });
  const openEdit = async () => {
    await row().click();
    await page.getByRole("button", { name: "Edytuj ćwiczenie i zdjęcie", exact: true }).click();
    return form("Edytuj ćwiczenie");
  };
  await nav("Baza");
  await page.getByRole("button", { name: "Dodaj własne ćwiczenie", exact: true }).click();
  const add = form("Dodaj ćwiczenie");
  await add.getByLabel("Nazwa ćwiczenia").fill(name);
  await add.locator('input[type="file"]').setInputFiles(fixture("exercise-photos-v1.webp"));
  const first = await add.getByRole("img", { name: "Podgląd zdjęcia ćwiczenia" }).getAttribute("src");
  assert.ok(first.startsWith("data:image/jpeg;base64,") && first.length < 110000);
  await add.getByRole("button", { name: "Dodaj do bazy", exact: true }).click();
  assert.equal((await saved()).customPhoto, first);
  await page.reload();
  await nav("Baza");
  assert.equal(await row().locator(".exercise-photo-thumb").count(), 1);
  let editor = await openEdit();
  await editor.locator('input[type="file"]').setInputFiles(fixture("exercise-photos-v1-2.webp"));
  await page.waitForFunction(old => {
    const src = document.querySelector(".exercise-photo-field img")?.src;
    return src && src !== old;
  }, first);
  await editor.getByRole("button", { name: "Zapisz zmiany", exact: true }).click();
  const edited = await saved();
  assert.notEqual(edited.customPhoto, first);
  await nav("Plany");
  await page.getByRole("button", { name: "Utwórz nowy plan", exact: true }).click();
  await page.getByLabel("Nazwa planu").fill("Test zdjęcia ćwiczenia");
  const defaultExercise = page.locator(".plan-exercise-edit > button").first();
  if (await defaultExercise.count()) await defaultExercise.click();
  await page.getByLabel("Dodaj ćwiczenie do planu").selectOption(String(edited.id));
  await page.getByRole("button", { name: "Zapisz plan", exact: true }).click();
  await page.locator(".plan-card").filter({ hasText: "Test zdjęcia ćwiczenia" }).getByRole("button", { name: "Rozpocznij" }).click();
  await page.locator(".workout-photo-preview > summary").click();
  await page.getByRole("button", { name: "Powiększ zdjęcie ćwiczenia" }).click();
  const photo = page.getByRole("dialog", { name: "Zdjęcie ćwiczenia", exact: true }).getByRole("img", { name });
  assert.equal(await photo.getAttribute("src"), edited.customPhoto);
  await photo.evaluate(image => image.decode());
  if (process.env.PHOTO_SCREENSHOT) await page.screenshot({ path: process.env.PHOTO_SCREENSHOT });
  await page.getByRole("button", { name: "Zamknij zdjęcie", exact: true }).click();
  await page.locator(".brand").click();
  await nav("Baza");
  editor = await openEdit();
  await editor.getByRole("button", { name: "Usuń zdjęcie", exact: true }).click();
  await editor.getByRole("button", { name: "Zapisz zmiany", exact: true }).click();
  assert.equal((await saved()).customPhoto, null);
  assert.equal(await row().locator(".exercise-photo-thumb").count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS: zdjęcie własnego ćwiczenia, kompresja, zapis, reload, wymiana, pełny obraz w treningu, usunięcie.");
} finally {
  await browser.close();
}
