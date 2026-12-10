import test from "node:test";
import assert from "node:assert/strict";
import { readBackup, restoreBackup } from "../src/backup.js";
import { foodTotals, mealValues, portionValues } from "../src/nutrition.js";
import { parsePlanImport } from "../src/planImport.js";
import { reportData, reportMarkdown } from "../src/reports.js";
import { catalog, starterExercises } from "../src/catalog.js";
import { exportSnapshot } from "../src/preferences.js";

test("import supports stable IDs, aliases, optional rest and a repetition range", () => {
  const library = [...starterExercises,...catalog];
  const quick = parsePlanImport("A\nLat pulldown – 3 × 8–12; przerwa 0 s\nWyciskanie – 4 × 8",library);
  assert.equal(quick.rows[0].id,2);
  assert.deepEqual(quick.rows[0].targets,{sets:3,reps:8,repsMax:12,rest:0});
  assert.equal(quick.rows[1].id,null);
  assert.ok(quick.rows[1].candidates.length > 1);
  assert.throws(()=>parsePlanImport('{"version":7}',library),/wersji 1/);
  assert.throws(()=>parsePlanImport("A\nĆwiczenie – 3 × 10 s",library),/czasowe/);
  assert.throws(()=>parsePlanImport("A\nĆwiczenie – 3 × 16–8",library),/Zakres/);
});

test("missing macro is distinct from zero and portions are captured as new entries", () => {
  const original = mealValues({name:"Posiłek",kcal:"250",protein:0,time:"12:00"},"2026-12-10");
  assert.deepEqual(portionValues(original,"1,5"),{kcal:375,protein:0,carbs:null,fat:null});
  const two = [original,{...original,kcal:null,protein:8}];
  assert.deepEqual(foodTotals(two).kcal,{value:250,known:1,missing:1});
  assert.deepEqual(foodTotals(two).carbs,{value:null,known:0,missing:2});
});

test("report covers a full period and keeps absent data and historic sessions distinguishable", () => {
  const report = reportData({workouts:[],measurements:[],mealEntries:[{name:"Owsianka",date:"2026-12-10",time:"12:00",kcal:520}]},
    {kind:"week",day:"2026-12-10"});
  assert.equal(report.from,"2026-12-07");assert.equal(report.to,"2026-12-13");
  assert.match(reportMarkdown(report),/Dni z wpisami: 1 \/ 7/);
  assert.match(reportMarkdown(report),/Białko: — g · brak w 1 wpisach/);
});

test("restore validates shape, preserves original measurements and excludes other account photo paths", () => {
  const data = { plans:[],exercises:[],measurements:[{date:"2026-12-10",weight:80}],workouts:[],
    progressPhotos:[{id:"s",date:"2026-12-10",angle:"front",path:"other/2026-12-10/1.jpg"}] };
  const parsed = readBackup(exportSnapshot(data),"me");
  assert.equal(parsed.skippedPhotos,1);
  assert.deepEqual(restoreBackup({},parsed).measurements,data.measurements);
  assert.throws(()=>restoreBackup({activeSession:{}},parsed),/Zakończ/);
  assert.throws(()=>readBackup('{"application":"Pakiernia u Matiego","formatVersion":2,"data":{"__proto__":{}}}',"me"),/niedozwolone/);
});
