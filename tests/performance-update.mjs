import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { catalog,starterExercises } from "../src/catalog.js";
import { dateKey } from "../src/training.js";
import { shiftDay } from "../src/nutrition.js";
import { themes } from "../src/preferences.js";

const engine = process.env.BROWSER_ENGINE || "chromium";
const { [engine]: runner } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await runner.launch(engine === "chromium" ? {executablePath:process.env.CHROMIUM_PATH} : {});
const folder = process.env.CAPTURE_DIR;
if (folder) await mkdir(folder,{recursive:true});
const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
const servers = [];
async function serve(directory) {
  const root = resolve(directory);
  const server = createServer(async (req,res) => {
    const name = new URL(req.url,"http://127.0.0.1").pathname;
    try {
      const file = join(root,name === "/" ? "index.html" : name);
      res.writeHead(200,{"content-type":types[extname(file)] || "application/octet-stream"});
      res.end(await readFile(file));
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  servers.push(server);
  return "http://127.0.0.1:"+server.address().port+"/";
}
const url = await serve(process.argv[2] || "dist");
const oldUrl = process.argv[3] && await serve(process.argv[3]);
const bench = catalog.find(item => item.id === 100);
const replacement = catalog.find(item => item.id === 130);
const pushup = catalog.find(item => item.id === 102);
const unknown = {id:"custom-performance",name:"Własny wyciąg",category:"Plecy",equipment:"Wyciąg",sets:3,reps:10,rest:60};
const plan = {id:"verified-performance",name:"Próba 2.1",exercises:[bench.id],targets:{[bench.id]:{sets:4,reps:8,rest:60}}};
const today = dateKey();
const ago = number => shiftDay(today,-number);
const set = (weight,reps,options={}) => ({weight,reps,completed:true,...options});
const session = (id,age,exercises) => ({id,plan,completedAt:new Date(ago(age)+"T12:00:00").getTime(),durationSeconds:100,volume:0,exercises});
const fixture = { plans:[plan], bodyProfile:{model:"male"}, preferences:{theme:"teal"}, exercises:[...starterExercises,...catalog,unknown], catalogVersion:2,
  workouts:[
    session("previous-2",1,[{...bench,sets:[set(60,8,{rir:1}),set(62.5,8)]},{...replacement,sets:[set(27.5,10)]},{...pushup,sets:[set(0,12)]}]),
    session("older-1",3,[{...bench,sets:[set(57.5,8)]},{...unknown,sets:[set(30,8)]}]),
    session("old-archival",45,[{...bench,sets:[set(55,8)]},{...unknown,skipped:true,sets:[set(30,8)]}]),
  ],
  measurements:[
    {id:"prior",date:ago(38),weight:84,waist:92},
    {id:"week",date:ago(6),weight:82.8,waist:91,bicepsLeft:36},
    {id:"few",date:ago(3),weight:82.4,chest:102},
    {id:"yesterday",date:ago(1),weight:82.1,waist:89.5,bicepsLeft:36.4},
  ],
  mealEntries:[
    {id:"lunch",date:ago(1),name:"Obiad",kcal:1200,protein:82,carbs:140},
    {id:"dinner",date:ago(1),name:"Kolacja",kcal:700,protein:40,fat:25},
    {id:"other-food",date:ago(2),name:"Posiłek",kcal:1900,protein:128,fat:65,carbs:183},
  ],
};
const errors = [];
const makePage = async (target,data) => {
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"pl-PL",timezoneId:"Europe/Warsaw",serviceWorkers:"block"});
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  page.on("pageerror",error => errors.push(error.message));
  await page.addInitScript(saved => {
    if (!localStorage.getItem("pakiernia.v2.local")) localStorage.setItem("pakiernia.v2.local",JSON.stringify({data:saved}));
  },data);
  await page.goto(target);
  return {page,context};
};
const button = (page,name) => page.getByRole("button",{name,exact:true}).first();
const nav = (page,name) => button(page.getByRole("navigation",{name:"Nawigacja główna"}),name).click();
const progress = (page,name) => button(page.getByRole("group",{name:"Widoki progresu"}),name).click();
const shot = async (page,name) => { if (folder && engine === "chromium") await page.screenshot({path:join(folder,name+".png"),animations:"disabled"}); };
const read = page => page.evaluate(() => JSON.parse(localStorage.getItem("pakiernia.v2.local")).data);
const start = async page => {
  await nav(page,"Trening");
  await button(page.locator(".plan-card").filter({hasText:plan.name}),"Rozpocznij").click();
};
async function saveSet(page,index,weight,reps) {
  await page.getByLabel("Ciężar serii "+index,{exact:true}).fill(String(weight));
  await page.getByLabel("Powtórzenia serii "+index,{exact:true}).fill(String(reps));
  await button(page,"Zatwierdź serię "+index).click();
}
const waitText = (locator,pattern) => locator.filter({hasText:pattern}).first().waitFor();
async function fit(page,area) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),"Poziomy overflow " + area);
  if (area === "mapa") {
    const button = page.locator(".muscle-figure svg [aria-label='Klatka piersiowa']").first();
    assert.ok((await button.boundingBox())?.width > 12);
    const visible = await page.locator(".muscle-figure").evaluate(el => {
      const r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth+1;
    });
    assert.ok(visible,"Mapa w granicach widoku");
  }
}

try {
  if (oldUrl && engine === "chromium") {
    const old = await makePage(oldUrl,fixture);
    await nav(old.page,"Progres"); await progress(old.page,"Sylwetka"); await shot(old.page,"00-przed-sylwetka");
    await start(old.page); await saveSet(old.page,1,60,10); await shot(old.page,"00-przed-trening");
    await old.context.close();
  }
  const {page,context} = await makePage(url,fixture);
  await start(page);
  await saveSet(page,1,60,10);
  await waitText(page.locator(".series-live-summary"),/\+2 powt\./);
  await waitText(page.locator(".series-live-summary"),/rekord/i);
  await page.locator(".content").evaluate(el=>el.scrollTop=0);
  await shot(page,"01-trening-porownanie");
  await saveSet(page,2,65,8);
  await waitText(page.locator(".series-live-summary"),/\+2,5 kg/);
  await saveSet(page,3,65,9);
  await waitText(page.locator(".series-live-summary"),/Brak porównywalnej serii/);
  await saveSet(page,4,65,9);
  await waitText(page.locator(".series-live-summary"),/Brak porównywalnej serii/);
  await button(page,"Zamień").click();
  const dialog = page.getByRole("dialog");
  assert.match(await dialog.locator(".replacement-row").first().innerText(),/Wyciskanie hantli na ławce poziomej/);
  const thumbnails = dialog.locator(".replacement-row img");
  await Promise.all(await thumbnails.all().then(items => items.map(item => item.evaluate(img => img.decode()))));
  await shot(page,"02-zamienniki");
  await dialog.getByLabel("Szukaj ćwiczenia do sesji").fill("hantli na ławce poziomej");
  await button(dialog,"Proponowany zamiennik: "+replacement.name).click();
  await dialog.getByLabel("Potwierdzam zamianę ćwiczenia").check();
  await button(dialog,"Zamień w treningu").click();
  await waitText(page.locator(".previous-workout"),/27,5 kg/);
  assert.equal(await page.getByLabel("Ciężar serii 1",{exact:true}).inputValue(),"27.5");
  const persisted = await read(page);
  assert.equal(persisted.activeSession.exercises[0].sets.filter(set=>set.completed).length,4);
  assert.deepEqual(persisted.plans[0].exercises,[100]);
  await page.reload();
  await button(page,"Wznów rozpoczęty trening").click();
  await waitText(page.locator(".previous-workout"),/27,5 kg/);
  await button(page,"Zakończ trening").click();
  await button(page,"Zapisz trening").click();
  await waitText(page.locator(".workout-records"),/Nowe rekordy/);
  await nav(page,"Progres");
  await progress(page,"Mięśnie");
  await waitText(page.locator(".muscle-result"),/Klatka piersiowa/);
  assert.equal(await page.locator(".muscle-result dd").first().textContent(),"9");
  assert.equal(await page.locator(".muscle-result .performance-link").first().evaluate(button => getComputedStyle(button).borderLeftWidth),"0px");
  await shot(page,"03-mapa-przod");
  await page.locator(".muscle-result").scrollIntoViewIfNeeded();
  await shot(page,"03a-mapa-serie");
  await button(page,"Tył").click();
  await page.locator(".muscle-figure [role=button][aria-label='Najszersze grzbietu']").click({position:{x:10,y:15}});
  await waitText(page.locator(".muscle-result h2"),/Najszersze/);
  await shot(page,"04-mapa-tyl");
  await button(page,"Bieżący tydzień").click();
  await page.getByLabel("Model mapy mięśni").selectOption("female");
  await button(page,"Przód").click();
  await page.getByLabel("Partia mięśniowa").selectOption("chest");
  await button(page,"Całość").click();
  assert.equal(await page.locator(".muscle-result dd").first().textContent(),"10");
  for (const width of [320,375,390,430]) {
    await page.setViewportSize({width,height:844});
    await fit(page,"mapa");
  }
  await page.setViewportSize({width:390,height:844});
  await shot(page,"05-mapa-kobieca");
  await page.getByText("Nieuzupełnione ćwiczenia (1)").click();
  await button(page,unknown.name).click();
  await dialog.getByText("Mięśnie i wzorzec ruchu",{exact:false}).click();
  await dialog.getByLabel("Wzorzec ruchu").selectOption("row");
  await dialog.getByLabel("Rodzaj ćwiczenia").selectOption("compound");
  await dialog.getByRole("group",{name:"Mięśnie główne"}).getByLabel("Najszersze grzbietu",{exact:true}).check();
  await button(dialog,"Zapisz zmiany").click();
  await dialog.getByRole("button",{name:"Zamknij",exact:true}).click();
  assert.equal((await read(page)).exercises.find(item => item.id===unknown.id).trainingMetadata.movement,"row");
  await progress(page,"Sylwetka");
  await waitText(page.locator(".body-performance"),/82,1 kg/);
  const average = page.locator(".body-performance .chart-average");
  await average.waitFor();
  await shot(page,"06-analiza-sylwetki");
  await page.getByText("Średnie żywienie",{exact:true}).click();
  await waitText(page.locator(".body-performance"),/Dni z wartością/);
  for (const width of [320,375,390,430]) { await page.setViewportSize({width,height:844}); await fit(page,"sylwetka"); }
  await page.setViewportSize({width:390,height:844});
  await progress(page,"Rekordy");
  await button(page,"Historia").click();
  await page.getByLabel("Wyszukaj rekordy").fill("Wyciskanie sztangi");
  await waitText(page.locator(".performance-records"),/65 kg/);
  for (const width of [320,375,390,430]) { await page.setViewportSize({width,height:650}); await fit(page,"rekordy"); }
  await page.setViewportSize({width:390,height:844});
  await page.getByLabel("Wyszukaj rekordy").blur();
  await shot(page,"07-centrum-rekordow");
  await button(page,"Zobacz trening rekordu").click();
  await button(dialog,"Edytuj trening").click();
  await button(dialog,"Usuń serię 4").click();
  await button(dialog,"Zapisz zmiany").click();
  const edited = (await read(page)).workouts[0];
  assert.equal(edited.exercises[0].sets.length,3);
  await page.locator(".history-list .history-row").first().locator(".history-options").click();
  await button(dialog,"Usuń wpis").click();
  await button(dialog,"Potwierdź usunięcie").click();
  assert.ok(!(await read(page)).workouts.some(item => item.id === edited.id));
  await page.getByText("Kosz (1)",{exact:true}).click();
  await button(page,"Przywróć "+plan.name).click();
  assert.ok((await read(page)).workouts.some(item => item.id === edited.id && item.exercises[0].sets.length === 3));
  assert.deepEqual(errors,[]);
  await context.close();
  const themesPage = engine === "chromium" ? await makePage(url,fixture) : null;
  if (themesPage) {
    for (const theme of themes) {
      await themesPage.page.evaluate(id => {
        const key = "pakiernia.v2.local", snapshot = JSON.parse(localStorage.getItem(key));
        snapshot.data.preferences.theme = id;
        localStorage.setItem(key,JSON.stringify(snapshot));
      },theme.id);
      await themesPage.page.reload();
      await nav(themesPage.page,"Progres");
      await progress(themesPage.page,"Mięśnie");
      assert.equal(await themesPage.page.locator(".muscle-map").evaluate(el => getComputedStyle(el).getPropertyValue("--accent").trim()),theme.accent);
    }
    await themesPage.context.close();
  }

  const empty = await makePage(url,{workouts:[],measurements:[],mealEntries:[]});
  await nav(empty.page,"Progres");
  await progress(empty.page,"Mięśnie");
  await waitText(empty.page.locator(".muscle-result"),/Brak zapisanych serii/);
  await progress(empty.page,"Rekordy");
  await waitText(empty.page.locator(".performance-panel"),/Brak rekordów/);
  await progress(empty.page,"Sylwetka");
  await waitText(empty.page.locator(".body-performance"),/nie zapisano masy ciała/);
  assert.deepEqual(errors,[]);
  await empty.context.close();
  console.log(`PASS ${engine}: zapis i porównania, zamiana i reload, mapa, własne metadane, sylwetka, rekordy, edycja historii, puste stany i 4 szerokości.`);
} finally {
  await browser.close();
  for (const server of servers) server.close();
}
