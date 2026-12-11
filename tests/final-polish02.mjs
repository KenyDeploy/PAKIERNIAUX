import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { catalog,starterExercises } from "../src/catalog.js";

const engine=process.env.BROWSER_ENGINE || "chromium";
const playwright=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser=await playwright[engine].launch({executablePath:engine==="chromium"?process.env.CHROMIUM_PATH:undefined});
const url=process.env.APP_URL || "http://127.0.0.1:4187/";
const output=process.env.CAPTURE_DIR;
if (output) await mkdir(output,{recursive:true});
const bench = starterExercises[0], bodyweight = catalog.find(item => item.name === "Pompki");
const unrecorded = starterExercises[2];
const plan = {id:"polish02",name:"Cztery serie",exercises:[bench.id,bodyweight.id,unrecorded.id],targets:{[bench.id]:{sets:4,reps:8,rest:90}}};
const other = {id:"other",name:"Drugi plan",exercises:[unrecorded.id]};
const date = new Date();
date.setDate(date.getDate()-1);
date.setHours(8,15,0,0);
const previousAt = new Date(date);
previousAt.setHours(18,30);
const savedSet = (weight,reps) => ({weight,reps,completed:true});

try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"pl-PL",timezoneId:"Europe/Warsaw"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(7500);
  const control = (label,scope=page) => scope.getByRole("button",{name:label,exact:true}).first();
  const click=(label,scope=page)=>control(label,scope).click();
  const dialog=()=>page.getByRole("dialog");
  const field=(title,index)=>page.getByLabel(title+" serii "+index,{exact:true});
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("pakiernia.v2.local")).data);
  const previous=page.locator(".previous-workout");
  const shot=async label=>{if(output)await page.screenshot({path:join(output,label+".png"),animations:"disabled"});};
  async function set(index, weight, reps) {
    await field("Ciężar",index).fill(String(weight));
    await field("Powtórzenia",index).fill(String(reps));
    await click("Zatwierdź serię "+index);
  }

  await page.goto(url);
  await page.evaluate(({plan,other,firstTime,recentTime,bench,bodyweight}) => {
    localStorage.setItem("pakiernia.v2.local",JSON.stringify({revision:0,data:{plans:[plan,other],workouts:[
      {id:"previous",plan,completedAt:recentTime,durationSeconds:90,volume:330,exercises:[
        {...bench,sets:[{weight:21,reps:8,completed:true},{weight:27,reps:6,completed:true}]},
        {...bodyweight,sets:[{weight:0,reps:12,completed:true}]},
      ]},
      {id:"older",plan,completedAt:firstTime,durationSeconds:100,volume:360,exercises:[{...bench,sets:[{weight:40,reps:9,completed:true}]}]},
    ]}}));
  },{plan,other,firstTime:date.getTime(),recentTime:previousAt.getTime(),bench,bodyweight});
  await page.reload();
  await click("Trening");
  await page.locator(".plan-card").filter({hasText:plan.name}).getByRole("button",{name:"Rozpocznij",exact:true}).click();
  assert.match(await previous.innerText(),/2 serie/);
  assert.match(await previous.innerText(),/21 kg × 8/);
  assert.match(await previous.innerText(),/27 kg × 6/);
  assert.match(await previous.locator("[data-matching=true]").innerText(),/Seria 1/);
  assert.equal(await field("Ciężar",1).inputValue(),"21");
  await set(1,30,10);
  assert.equal(await field("Ciężar",2).inputValue(),"27");
  assert.equal(await field("Powtórzenia",2).inputValue(),"6");
  assert.match(await previous.locator("[data-matching=true]").innerText(),/Seria 2/);
  await set(2,34,7);
  assert.match(await previous.innerText(),/Brak serii 3 w poprzednim treningu/);
  assert.match(await page.locator(".series-suggestion").innerText(),/tej sesji/);
  assert.equal(await field("Ciężar",3).inputValue(),"34");
  assert.equal(await field("Powtórzenia",3).inputValue(),"7");
  assert.doesNotMatch(await previous.innerText(),/34 kg/);
  assert.equal(await previous.locator(".saved-series li").count(),2);
  await page.locator(".content").evaluate(el=>{el.scrollTop=0;});
  await shot("01-poprzednie-dwie-biezaca-trzecia");
  await previous.locator("summary").click();
  assert.equal(await previous.locator(".saved-series").isVisible(),false);
  await previous.locator("summary").click();
  await click("Pełna historia ćwiczenia");
  assert.match(await dialog().innerText(),/Serie z ostatniego treningu/);
  await page.keyboard.press("Escape");
  // Full history may go back through the shorter history sheet.
  if (await dialog().count()) await page.keyboard.press("Escape");

  await set(3,36,5);
  assert.equal(await field("Ciężar",4).inputValue(),"36");
  assert.equal(await field("Powtórzenia",4).inputValue(),"5");
  await set(4,38,4);
  assert.equal((await read()).activeSession.exercises[0].sets.filter(row=>row.completed).length,4);
  assert.deepEqual((await read()).workouts.find(workout=>workout.id==="previous").exercises[0].sets,[savedSet(21,8),savedSet(27,6)]);
  await click("Następne ćwiczenie");
  assert.match(await previous.innerText(),/12 powt. · bez dodatkowego obciążenia/);
  await click("Zakończ przerwę poprzedniego ćwiczenia");
  await page.locator(".compact-rest").waitFor({state:"hidden"});
  await click("Następne ćwiczenie");
  assert.match(await previous.innerText(),/Brak zapisanych treningów/);
  assert.equal(await field("Ciężar",1).inputValue(),"");
  await click("Zakończ trening");
  await click("Zapisz trening");
  assert.equal((await read()).workouts[0].exercises[0].sets.length,4);
  const sameDay=page.locator(".history-entry-date .history-time");
  assert.equal(await sameDay.count(),2);
  assert.equal(new Set(await sameDay.allTextContents()).size,2);

  await page.getByRole("group",{name:"Widoki treningu"}).getByRole("button",{name:"Ćwiczenia",exact:true}).click();
  assert.equal(await page.locator(".exercise-row .p2-exercise-thumb").count(),72);
  for (const width of [320,375,390,430]) {
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),"Katalog przy "+width+" px");
    assert.ok(await page.locator(".catalog-filter-popover summary").evaluate(el=>el.getBoundingClientRect().width>=44 && el.getBoundingClientRect().height>=44));
  }
  await page.setViewportSize({width:390,height:844});
  await shot("02-katalog");
  await click("Szczegóły: "+bench.name);
  assert.equal(await dialog().locator('input,textarea,select').count(),0);
  assert.match(await dialog().innerText(),/Ostatnie wyniki/);
  await shot("03-szczegoly-cwiczenia");
  await click("Dodaj do planu");
  await dialog().getByLabel("Wybierz plan").selectOption(other.id);
  await click("Dodaj do wybranego planu");
  assert.ok((await read()).plans.find(item=>item.id===other.id).exercises.includes(bench.id));
  await click("Edytuj ćwiczenie i zdjęcie");
  assert.ok(await dialog().getByLabel("Przerwa (sekundy)").isVisible());
  assert.ok(await dialog().getByLabel("Skok ciężaru (kg)").isVisible());
  await dialog().getByLabel("Przerwa (sekundy)").fill("99");
  await click("Zapisz zmiany");
  assert.equal((await read()).exercises.find(item=>item.id===bench.id).rest,99);
  assert.equal(await dialog().locator('input,textarea,select').count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS "+engine+": dwie wcześniejsze serie → cztery nowe, oddzielone sugestie, masa ciała, brak historii, godziny sesji, 72 zdjęcia, przegląd/edycja i dodawanie do planu.");
} finally { await browser.close(); }
