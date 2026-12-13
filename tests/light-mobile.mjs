import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { starterExercises } from "../src/catalog.js";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const url = process.env.APP_URL || "http://127.0.0.1:4187/";
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  for (const [width,height] of [[320,568],[375,667],[390,844],[430,932]]) {
    const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,locale:"pl-PL",serviceWorkers:"block"});
    page.setDefaultTimeout(5000);
    const button = name => page.getByRole("button",{name,exact:true});
    await page.goto(url);
    await page.evaluate(exercise => {
      const plan = {id:"mobile",name:"Góra ciała",exercises:[exercise.id],targets:{[exercise.id]:{sets:4,reps:8,rest:90}}};
      const workouts = [{id:"earlier",plan,completedAt:Date.now()-86400000,durationSeconds:1200,volume:180,
        exercises:[{...exercise,sets:[{weight:22.5,reps:8,completed:true}]}]}];
      localStorage.setItem("pakiernia.v2.local",JSON.stringify({revision:0,data:{plans:[plan],workouts,preferences:{theme:"light"}}}));
    },starterExercises[0]);
    await page.reload();
    await page.locator('.app-shell[data-theme="light"]').waitFor();
    await button("Rozpocznij trening").tap();
    const weight = page.getByLabel("Ciężar serii 1",{exact:true});
    await weight.scrollIntoViewIfNeeded();
    assert.equal(await weight.getAttribute("inputmode"),"none");
    const before = await weight.boundingBox();
    await weight.tap();
    const pad = page.locator(".series-pad");
    for (const digit of ["2","7",",","5"]) await pad.getByRole("button",{name:digit,exact:true}).tap();
    await pad.locator(".pad-values button").last().tap();
    await pad.getByRole("button",{name:"6",exact:true}).tap();
    await button("Zamknij klawiaturę").tap();
    await pad.waitFor({state:"detached"});
    assert.equal(await weight.inputValue(),"27,5");
    assert.equal(await page.getByLabel("Powtórzenia serii 1",{exact:true}).inputValue(),"6");
    const after = await weight.boundingBox();
    assert.ok(Math.abs(before.y-after.y)<1 && Math.abs(before.x-after.x)<1,"Zmiana pozycji pola przy "+width+" px");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await button("Cała sesja").tap();
    assert.match(await page.locator(".overview").innerText(),/Szkic 27,5 × 6/);
    await button("Ćwiczenie").tap();
    await weight.tap();
    await button("Zapisz serię 1").tap();
    await pad.waitFor({state:"detached"});
    const next = await page.getByLabel("Ciężar serii 2",{exact:true}).boundingBox();
    assert.ok(Math.abs(before.y-next.y)<1,"Zmiana pozycji po zapisie przy "+width+" px");
    await button("Wydłuż przerwę o 15 sekund").tap();
    assert.match(await page.locator(".rest-host [role=timer]").innerText(),/01:4[0-5]/);
    await page.reload();
    await button("Wznów rozpoczęty trening").tap();
    await page.locator(".table").waitFor();
    assert.match(await page.locator(".table").innerText(),/27[,.]5 × 6/);
    console.log("PASS",width,height,"px");
    await page.close();
  }
} finally {
  await browser.close();
}
