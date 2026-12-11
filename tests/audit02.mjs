import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { catalog, starterExercises } from "../src/catalog.js";
import { dateKey } from "../src/training.js";
import { themes } from "../src/preferences.js";

const engine = process.env.BROWSER_ENGINE || "chromium";
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await playwright[engine].launch({executablePath:engine === "chromium" ? process.env.CHROMIUM_PATH : undefined});
const url = process.env.APP_URL || "http://127.0.0.1:4185/";
const captureDir = process.env.CAPTURE_DIR;
if (captureDir) await mkdir(captureDir,{recursive:true});
const key = "pakiernia.v2.local";
const exercises = [...starterExercises,...catalog];
const bench = catalog.find(item => item.name === "Wyciskanie sztangi na ławce poziomej");
const pressdown = starterExercises.find(item => item.id === 6);
const pushup = catalog.find(item => item.name === "Pompki");
const name = bench.name;
const now = Date.now(), today = dateKey(now);
const dayAgo = count => now - count * 86400000;
const plan = {id:"audit02",name:"Góra ciała — sztanga i wyciąg",rotation:"A",duration:"40 min",exercises:[bench.id,pressdown.id],targets:{
  [bench.id]:{sets:3,reps:10,rest:120},
  [pressdown.id]:{sets:3,reps:12,rest:60},
}};
const older = (id, when, exercise, weight, reps, sets = 1) => ({
  id, completedAt:when, durationSeconds:58, volume:weight * reps * sets, plan,
  exercises:[{...exercise,note:"Notatka z kontrolnej sesji",sets:Array.from({length:sets},() => ({weight,reps,completed:true,rir:2}))}],
});
const base = {
  schemaVersion:2,catalogVersion:2,exercises,plans:[plan,{...plan,id:"audit02-b",name:"Dół ciała — podstawy",rotation:"B",exercises:[3],targets:{3:{sets:3,reps:8,rest:90}}},{...plan,id:"audit02-c",name:"Technika i masa ciała",rotation:"C",exercises:[pushup.id],targets:{}}],
  completedDays:[],waterByDate:{[today]:1.2},bodySetup:{status:"deferred"},bodyProfile:{model:"male"},
  preferences:{theme:"graphite-teal",weeklyGoal:3},exerciseFavourites:{[bench.id]:true},
  mealEntries:[],mealFavourites:[],measurements:[],workouts:[],progressPhotos:[],activeSession:null,
};
const filled = {...base,
  workouts:[older("earlier-10",dayAgo(3),bench,86,10,2),older("earlier-8",dayAgo(5),bench,92,8),older("pushup",dayAgo(7),pushup,0,14)],
  measurements:[{id:"w1",date:dateKey(dayAgo(10)),weight:82.9,waist:88.6,chest:102.1},{id:"w2",date:today,weight:82.4,waist:87.4,chest:103.5}],
  nutritionGoals:{kcal:2450,protein:180,carbs:280,fat:75},
  mealEntries:[{id:"meal-1",name:"Owsianka z jogurtem",date:today,time:"08:30",kcal:610,protein:39,carbs:73,fat:18},
    {id:"meal-2",name:"Kurczak z ryżem i warzywami",date:today,time:"13:00",kcal:715,protein:52,carbs:81,fat:21},
    {id:"meal-3",name:"Twaróg z borówkami",date:today,time:"18:00",kcal:370,protein:36,carbs:null,fat:9}],
  mealFavourites:[{id:"f1",name:"Owsianka z jogurtem",kcal:610,protein:39,carbs:73,fat:18}],
};

const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"pl-PL",timezoneId:"Europe/Warsaw",acceptDownloads:true});
const page = await context.newPage();
page.setDefaultTimeout(7500);
const errors = [], outbound = [];
page.on("pageerror",error => errors.push(error.message));
page.on("request",request => {
  const requestUrl = new URL(request.url());
  if (["http:","https:"].includes(requestUrl.protocol) && requestUrl.origin !== new URL(url).origin) outbound.push(requestUrl.origin);
});
const button = (label,scope=page) => scope.getByRole("button",{name:label,exact:true}).first();
const click = (label,scope=page) => button(label,scope).click();
const nav = label => click(label,page.getByRole("navigation",{name:"Nawigacja główna"}));
const sub = (group,label) => click(label,page.getByRole("group",{name:group,exact:true}));
const dialog = () => page.getByRole("dialog");
const read = () => page.evaluate(snapshotKey => JSON.parse(localStorage.getItem(snapshotKey)).data,key);
const title = text => page.getByRole("heading",{level:1,name:text,exact:true});
async function seed(data) {
  await page.evaluate(({data,key}) => localStorage.setItem(key,JSON.stringify({data,revision:0})),{data,key});
  await page.reload();
}
async function shot(name,{top=true}={}) {
  if(top) await page.evaluate(() => {window.scrollTo(0,0);const main=document.querySelector(".is-workout .content"); if(main)main.scrollTop=0;});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),"Poziomy overflow: "+name);
  if (!captureDir) return;
  await page.locator("img").evaluateAll(async images => {
    const visible = images.filter(img => { const bounds = img.getBoundingClientRect();return bounds.width > 0 && bounds.height > 0 && bounds.top < innerHeight && bounds.bottom > 0; });
    visible.forEach(img => { img.loading = "eager"; });
    await Promise.race([Promise.allSettled(visible.map(img => img.decode())),new Promise(resolve => setTimeout(resolve,3000))]);
  });
  await page.screenshot({path:join(captureDir,name+".png"),animations:"disabled",timeout:12000});
}
const save = index => button("Zatwierdź serię "+index);
async function fillSet(index, kg, reps, rir) {
  const weight = page.getByLabel("Ciężar serii "+index,{exact:true});
  if (await weight.count()) await weight.fill(String(kg));
  else await page.getByLabel("Ciężar serii "+index,{exact:false}).fill(String(kg));
  await page.getByLabel("Powtórzenia serii "+index,{exact:true}).fill(String(reps));
  if (rir != null) {
    await page.locator(".p2-rir summary").click();
    await page.getByLabel("Powtórzenia w zapasie").fill(String(rir));
  }
  await save(index).click();
}
const waitVisible = async locator => locator.waitFor({state:"visible"});

try {
  await page.goto(url);
  await seed({...base,plans:[]});
  await shot("01-dzis-pusty");
  await nav("Progres");
  await waitVisible(title("Siła"));
  await shot("02-sila-pusta");
  await sub("Widoki progresu","Sylwetka");
  await waitVisible(button("Dodaj pierwszy pomiar"));
  await shot("03-pomiary-puste");
  await page.getByRole("tab",{name:"Zdjęcia",exact:true}).click();
  await shot("04-zdjecia-puste");
  await nav("Jedzenie");
  await shot("05-jedzenie-puste");

  await seed(filled);
  await shot("06-dzis");
  await nav("Trening");
  await shot("07-plany");
  await click("Podejrzyj plan "+plan.name);
  await waitVisible(dialog().getByText(name,{exact:true}));
  await shot("08-plan-podglad");
  await click("Zamknij plan");
  await page.locator(".plan-card").filter({hasText:plan.name}).getByRole("button",{name:"Edytuj plan",exact:true}).click();
  await shot("33-plan-edytor");
  await click("Dodaj ćwiczenie z bazy");
  await waitVisible(dialog().getByLabel("Szukaj ćwiczenia do planu"));
  await shot("34-plan-wybor-cwiczenia",{top:false});
  await click("Zamknij");
  await click("Import z GPT");
  await dialog().getByLabel("Plan tekstowy lub JSON").fill(JSON.stringify({version:1,name:"Sesja testowa",exercises:[{id:bench.id,sets:3,reps:"8–12",rest:120}]}));
  await click("Sprawdź dopasowanie");
  await waitVisible(dialog().getByRole("button",{name:"Zapisz nowy plan",exact:true}));
  await shot("35-import-plan");
  await page.keyboard.press("Escape");
  if (await button("Odrzuć szkic").isVisible()) await click("Odrzuć szkic");
  await sub("Widoki treningu","Ćwiczenia");
  const catalogue = page.locator(".exercise-row .p2-exercise-thumb");
  assert.equal(await catalogue.count(),72);
  const pictures = await catalogue.evaluateAll(async tiles => {
    const urls = new Set();
    for (const tile of tiles) tile.firstElementChild.loading = "eager";
    for (const tile of tiles) {
      const img = tile.firstElementChild;
      await img.decode();
      const bounds = tile.getBoundingClientRect(), atlas = img.getBoundingClientRect();
      if (Math.abs(bounds.width/bounds.height - 1.5) > .04 ||
          Math.abs(atlas.width/bounds.width - 2) > .04 || Math.abs(atlas.height/bounds.height - 3) > .04 ||
          Math.abs(img.naturalWidth/img.naturalHeight - 1) > .015) throw Error("Niepełny kadr: "+img.src);
      urls.add(img.src);
    }
    return urls.size;
  });
  assert.equal(pictures,12);
  await shot("09-katalog");
  if (captureDir) {
    for (let group=0;group<4;group++) {
      await page.evaluate(index => {
        const overlay = document.createElement("section");
        overlay.id = "audit-contact-sheet";
        Object.assign(overlay.style,{position:"absolute",inset:"0 auto auto 0",width:"390px",minHeight:"844px",padding:"12px",zIndex:"120",background:"var(--bg)",display:"grid",alignContent:"start",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:"11px 8px"});
        const heading = document.createElement("h2");
        heading.textContent = "Kadry katalogu · " + (index + 1) + " / 4";
        heading.style.gridColumn = "1 / -1";
        overlay.append(heading);
        const rows = [...document.querySelectorAll(".exercise-row")].slice(index*18,index*18+18);
        rows.forEach(row => {
          const box = document.createElement("div"), caption = document.createElement("small");
          caption.textContent = row.querySelector(".exercise-open").textContent;
          Object.assign(caption.style,{display:"block",fontSize:"10px",lineHeight:"1.2",marginTop:"2px"});
          const frame = row.querySelector(".p2-exercise-thumb").cloneNode(true);
          frame.style.width = "100%";frame.firstElementChild.loading = "eager";
          box.append(frame,caption);overlay.append(box);
        });
        document.querySelector(".app-shell").append(overlay);
      },group);
      await page.locator("#audit-contact-sheet img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
      await shot("kadry-0"+(group+1));
      await page.locator("#audit-contact-sheet").evaluate(el=>el.remove());
    }
  }
  await click("Szczegóły: "+name);
  await shot("10-cwiczenie-szczegoly");
  await click("Historia i wykres");
  await waitVisible(page.locator(".strength-detail"));
  assert.match(await page.locator(".strength-detail").innerText(),/86 kg × 10/);
  assert.match(await page.locator(".strength-single").innerText(),/Pierwszy zapis/);
  await nav("Trening");
  await page.locator(".plan-card").filter({hasText:plan.name}).getByRole("button",{name:"Rozpocznij",exact:true}).click();
  await shot("11-sesja-pierwsza-seria");
  assert.equal(await button("Dodaj serię").isVisible(),false);
  assert.equal(await page.getByLabel("Ciężar serii 1",{exact:true}).inputValue(),"86");
  const photoBox = await page.locator(".session-photo .p2-exercise-thumb").boundingBox();
  assert.ok(Math.abs(photoBox.width/photoBox.height-1.5)<.03);
  await click("Powiększ zdjęcie ćwiczenia");
  await shot("12-zdjecie-pelny-ekran");
  await click("Zamknij zdjęcie");
  await click("Opcje ćwiczenia");
  await sub("Rozmiar zdjęcia w sesji","Duże");
  await click("Zamknij opcje ćwiczenia");
  await shot("13-duze-zdjecie");
  const full = await page.locator(".session-photo .p2-exercise-thumb").boundingBox();
  assert.ok(full.width > photoBox.width && Math.abs(full.width/full.height-1.5)<.03);
  await click("Opcje ćwiczenia");await sub("Rozmiar zdjęcia w sesji","Ukryte");await click("Zamknij opcje ćwiczenia");
  assert.equal(await page.locator(".session-photo").count(),0);
  assert.equal((await read()).preferences.exercisePhotoSize,"hidden");
  await click("Opcje ćwiczenia");await sub("Rozmiar zdjęcia w sesji","Kompaktowe");await click("Zamknij opcje ćwiczenia");
  await click("Zamień");await shot("14-zamiennik");
  assert.equal(await dialog().locator(".p2-exercise-thumb").count(),72);
  await click("Zamknij edycję sesji");
  await fillSet(1,88,10,2);
  assert.equal((await read()).activeSession.exercises[0].sets[0].rir,2);
  assert.match(await page.locator(".workout-last-result").innerText(),/serii 2/);
  await shot("15-zapis-i-przerwa",{top:false});
  await click("Dodaj serię");
  const weight = page.getByLabel("Ciężar serii 2",{exact:true});
  await weight.focus();
  await page.setViewportSize({width:390,height:430});
  await save(2).scrollIntoViewIfNeeded();
  assert.ok(await save(2).evaluate(el => {const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  assert.equal(await page.locator(".workout-action-dock").isVisible(),false);
  await shot("16-klawiatura-symulacja",{top:false});
  await weight.blur();
  await page.setViewportSize({width:390,height:844});
  await fillSet(2,88,10);
  await click("Ćwiczenia w sesji");await shot("17-lista-sesji");
  await dialog().getByRole("button",{name:new RegExp(pressdown.name)}).click();
  assert.match(await page.locator(".compact-rest").innerText(),new RegExp("Przerwa po: "+name));
  await shot("18-nastepne-cwiczenie");
  await fillSet(1,5,12);await click("Dodaj serię");await fillSet(2,5,12);await click("Dodaj serię");await fillSet(3,5,12);
  await click("Zakończ trening");
  assert.equal(await page.getByTestId("finish-set-count").innerText(),"5");
  assert.equal(await page.getByTestId("finish-rep-count").innerText(),"56");
  assert.match(await page.getByTestId("finish-volume").innerText(),/1.?940/);
  assert.match(await dialog().innerText(),/5 \/ 6 zaplanowanych/);
  await shot("19-zakonczenie");
  await click("Zapisz trening");
  const latest = (await read()).workouts[0];
  assert.equal(latest.volume,1940);
  assert.equal(latest.exercises[0].sets.length,2);
  assert.equal(latest.exercises[1].sets.length,3);
  assert.ok(latest.durationSeconds < 60);
  assert.match(await page.locator(".workout-summary").innerText(),/\b\d+ s\b/);
  await shot("20-historia");
  await click("Otwórz raport treningowy");
  await waitVisible(page.locator(".report-summary"));
  await shot("21-raport");
  await page.getByText("Pokaż treść raportu",{exact:true}).click();
  assert.match(await page.locator("pre.p2-report").innerText(),/88 kg × 10/);

  await nav("Progres");await waitVisible(title("Siła"));
  if (await button("Lista").isVisible()) await click("Lista");
  await shot("22-sila-lista");
  await page.getByLabel("Szukaj wyników ćwiczenia").fill("wyciskanie sztangi na ławce poziomej");
  await page.locator(".strength-results .strength-row").click();
  assert.match(await page.locator(".strength-detail").innerText(),/\+2 kg/);
  assert.ok(await page.locator(".strength-detail .trend-chart").count());
  await shot("23-sila-szczegoly");
  await sub("Metryka siły","Objętość");
  await shot("24-sila-objetosc");
  await click("Zobacz trening");
  await waitVisible(dialog());
  assert.match(await dialog().innerText(),/Prostowanie ramion/);
  await click("Edytuj trening");
  await shot("36-historia-edycja");
  await dialog().getByLabel("Czas (sekundy)").fill("48");
  await dialog().locator(".history-fields input").first().fill("90");
  await click("Zapisz zmiany");
  assert.equal((await read()).workouts[0].durationSeconds,48);
  assert.equal((await read()).workouts[0].volume,1960);
  await page.locator(".history-options").first().click();
  await click("Usuń wpis");await click("Potwierdź usunięcie");
  await nav("Progres");
  if (await button("Lista").isVisible()) await click("Lista");
  await page.getByLabel("Szukaj wyników ćwiczenia").fill(name);
  await page.locator(".strength-results .strength-row").click();
  assert.doesNotMatch(await page.locator(".strength-detail").innerText(),/90 kg/);
  await click("Lista");
  await page.getByLabel("Szukaj wyników ćwiczenia").fill("Pompki");
  await page.locator(".strength-results .strength-row").click();
  assert.match(await page.locator(".strength-detail").innerText(),/14 powt./);
  assert.equal(await button("Szac. 1RM").count(),0);

  await sub("Widoki progresu","Sylwetka");
  await shot("25-pomiary");
  await page.getByText("Pełna lista pomiarów",{exact:true}).click();
  await click("Porównaj daty");
  await shot("26-porownanie-pomiarow",{top:false});
  await page.getByRole("tab",{name:"Model",exact:true}).click();
  await page.getByTestId("body-illustration").locator("img").evaluate(img=>img.decode());
  await shot("27-model-sylwetki");
  await page.getByRole("tab",{name:"Zdjęcia",exact:true}).click();
  for (const [file, date] of [["male-front.webp",dateKey(dayAgo(5))],["male-front.webp",today]]) {
    await click("Dodaj zdjęcia");await dialog().getByLabel("Data zdjęć").fill(date);
    await dialog().getByLabel("Galeria · Przód").setInputFiles(fileURLToPath(new URL("../public/body-models/"+file,import.meta.url)));
    await click("Zapisz zdjęcia");await dialog().waitFor({state:"hidden"});
  }
  await waitVisible(page.locator(".p2-progress-image img").nth(1));
  assert.equal((await read()).progressPhotos.length,2);
  await shot("28-zdjecia-porownanie");
  await sub("Widoki progresu","Regularność");
  await shot("29-regularnosc");
  await nav("Jedzenie");await shot("30-jedzenie");
  await sub("Widoki żywienia","Ulubione");await click("Dodaj porcję: Owsianka z jogurtem");
  await sub("Typowe porcje","1,5");
  assert.match(await dialog().innerText(),/915 kcal/);
  await shot("31-porcje");
  await click("Dodaj do dziennika");
  assert.equal((await read()).mealEntries.length,4);
  await click("Ustawienia");
  await shot("32-ustawienia");
  await page.getByText("Wygląd",{exact:true}).scrollIntoViewIfNeeded();
  await shot("37-motywy",{top:false});
  for (const theme of themes) {
    await click(theme.name);
    assert.equal(await page.locator(".app-shell").evaluate(el=>getComputedStyle(el).getPropertyValue("--accent").trim()),theme.accent);
  }
  await click("Graphite Teal");await click("Zapisz motyw");
  await click("Wróć z ustawień");
  for (const width of [320,375,390,430]) {
    await page.setViewportSize({width,height:width===320 ? 740 : 844});
    for (const route of ["Dziś","Trening","Jedzenie","Progres","Raporty"]) {
      await nav(route);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),route+" "+width);
    }
    await click("Ustawienia");
    assert.ok(await button("Zwiększ cel tygodnia").evaluate(el => Math.min(el.getBoundingClientRect().height,el.getBoundingClientRect().width) >= 44));
    await click("Wróć z ustawień");
  }
  await page.setViewportSize({width:375,height:812});
  await page.addStyleTag({content:".app-shell { zoom: 1.2 }"});
  for (const route of ["Dziś","Trening","Jedzenie","Progres","Raporty"]) {
    await nav(route);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),"Powiększenie 120% "+route);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(outbound,[]);
  console.log("PASS "+engine+": 72 pełne kadry/12 atlasów, rozmiary zdjęć, pełna sesja 1940 kg/5 serii/56 powt., 48 s po edycji, porównanie/edycja/kosz, pomiary, zdjęcia, żywienie, raport, 11 motywów i 4 rozmiary.");
} finally {
  await browser.close();
}

