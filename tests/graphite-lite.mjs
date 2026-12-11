import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
const engine = process.env.BROWSER_ENGINE || "chromium";
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await playwright[engine].launch({executablePath:engine==="chromium"?process.env.CHROMIUM_PATH:undefined});
const url = process.env.APP_URL || "http://127.0.0.1:4186/";
const output = process.env.CAPTURE_DIR;
if (output) await mkdir(output,{recursive:true});
try {
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"pl-PL"});
  const errors = [];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(7500);
  const control = label => page.getByRole("button",{name:label,exact:true}).first();
  const click = label => control(label).click();
  const dialog = () => page.getByRole("dialog");
  const field = (label,index) => page.getByLabel(label+" serii "+index,{exact:true});
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("pakiernia.v2.local")).data);
  const shot = async name => {
    if (!output) return;
    await page.evaluate(() => {window.scrollTo(0,0);const scroller=document.querySelector(".is-workout .content");if(scroller)scroller.scrollTop=0;});
    await page.screenshot({path:join(output,name+".png"),animations:"disabled"});
  };
  await page.goto(url);
  await shot("01-dzis-pusty");
  await click("Dodaj 0,2 litra");
  assert.ok(Object.values((await read()).waterByDate).includes(.2));
  await click("Trening");
  await click("Import z GPT");
  await dialog().getByLabel("Plan tekstowy lub JSON").fill(JSON.stringify({version:1,name:"Sesja testowa 4",exercises:[{id:3,sets:4,reps:6,rest:150}]}));
  await click("Sprawdź dopasowanie");
  await click("Zapisz nowy plan");
  const values = [[14.5,6],[20,5],[25.5,4],[32,3],[35,2],[36,2],[37,2],[38,1]];
  for (const limit of [1,4,8]) {
    await click("Trening");
    await page.locator(".plan-card").filter({hasText:"Sesja testowa 4"}).getByRole("button",{name:"Rozpocznij",exact:true}).click();
    for (let index=1;index<=limit;index++) {
      if (index>4) await click("Dodaj serię");
      const [kg,reps]=values[index-1];
      if (limit===8 && index<=4) {
        assert.equal(await field("Ciężar",index).inputValue(),String(kg));
        assert.equal(await field("Powtórzenia",index).inputValue(),String(reps));
      }
      await field("Ciężar",index).fill(String(kg));
      await field("Powtórzenia",index).fill(String(reps));
      await click("Zatwierdź serię "+index);
      const rows=(await read()).activeSession.exercises[0].sets;
      assert.equal(rows.filter(row=>row.completed).length,index);
      assert.equal(rows.length,index<4?index+1:index);
      if (index<4) assert.equal(rows.at(-1).completed,false);
      assert.equal(await page.locator(".series-compact").count(),0);
      assert.equal(await page.getByRole("button",{name:"Wykonane serie ("+index+")",exact:true}).getAttribute("aria-expanded"),"false");
    }
    await shot("02-sesja-"+limit+"-serii");
    if (limit===1) {
      await click("Opcje przerwy");
      await click("Wstrzymaj przerwę");
      await click("Wznów przerwę");
      await click("Wydłuż przerwę o 15 sekund");
      await click("Zamknij panel treningu");
      await click("Minimalizuj trening");
      await page.reload();
      await click("Wznów rozpoczęty trening");
      assert.equal(await field("Ciężar",2).inputValue(),"14.5");
    }
    if (limit===8) {
      await click("Wykonane serie (8)");
      assert.equal(await page.locator(".series-compact").count(),8);
      await click("Edytuj serię 1");
      await field("Ciężar",1).fill("33");
      await click("Anuluj edycję");
      assert.equal((await read()).activeSession.exercises[0].sets[0].weight,"14.5");
      await click("Wykonane serie (8)");
      await click("Edytuj serię 1");
      const timer=(await read()).activeSession.restUntil;
      await field("Ciężar",1).fill("33");
      await click("Zatwierdź serię 1");
      const session=(await read()).activeSession;
      assert.equal(session.restUntil,timer);
      assert.equal(session.exercises[0].sets.length,8);
      assert.equal(session.exercises[0].sets[0].weight,"33");
      await click("Wykonane serie (8)");
      await click("Usuń serię 8");
      await click("Potwierdź usunięcie serii");
      assert.equal((await read()).activeSession.exercises[0].sets.length,7);
    }
    await click("Zakończ trening");
    await click("Zapisz trening");
    const result=(await read()).workouts[0];
    assert.equal(result.exercises[0].sets.length,limit===8?7:limit);
    const total=values.slice(0,limit===8?7:limit).reduce((sum,[kg,reps])=>sum+kg*reps,0)+(limit===8?(33-14.5)*6:0);
    assert.equal(result.volume,total);
  }
  await click("Dziś");
  await shot("03-dzis-wypelniony");
  assert.deepEqual(errors,[]);
  console.log("PASS "+engine+": zapis 1/4/8 serii, zmienne obciążenia i powtórzenia, historia per seria, pauza, wznowienie, edycja, usunięcie i poprawna objętość.");
} finally { await browser.close(); }
