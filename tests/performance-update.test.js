import test from "node:test";
import assert from "node:assert/strict";
import { catalog,starterExercises } from "../src/catalog.js";
import { exerciseHistory, exerciseHistoryIndex } from "../src/exerciseHistory.js";
import { liveComparison, liveRecords, recordCatalog, recordsForExercise } from "../src/performanceRecords.js";
import { exerciseMetadata, muscleActivity, muscles, rangeStart, replacementOptions } from "../src/exerciseMetadata.js";
import { bodyPeriod } from "../src/bodyPerformance.js";
import { editWorkout } from "../src/workoutHistory.js";
import { replaceSessionExercise } from "../src/sessionActions.js";
import { createSession } from "../src/training.js";
import { reportData, reportMarkdown } from "../src/reports.js";

const library = [...starterExercises,...catalog];
const bench = library.find(item => item.id === 100);
const pushup = library.find(item => item.id === 102);
const row = (weight,reps,options = {}) => ({ weight,reps,completed:true,...options });
const workout = (id,day,exercise,sets) => ({ id,completedAt:new Date(day+"T12:00:00").getTime(),
  exercises:[{...exercise,sets}], plan:{name:"Sesja"} });

test("live comparison matches the two actual historical slots, handles RIR and four current rows",() => {
  const prior = exerciseHistory([workout("prior","2026-12-10",bench,[row(60,8,{rir:1}),row(62.5,8)])],bench.id)[0];
  assert.match(liveComparison(row(60,10,{rir:2}),0,prior),/\+2 powt\..*RIR 1 → 2/);
  assert.match(liveComparison(row(65,9),1,prior),/\+2,5 kg.*\+1 powtórzenie.*\+85 kg objętości/);
  for (const index of [2,3]) assert.equal(liveComparison(row(70,8),index,prior),"Brak porównywalnej serii");
  assert.equal(liveComparison(row(60,8),0,null),"Pierwszy zapis");
  assert.equal(liveComparison(row(60,8,{completed:false}),0,prior),null);
  const own = exerciseHistory([workout("b","2026-12-11",pushup,[row(0,8),row(null,8)])],102)[0];
  assert.equal(liveComparison(row(0,8),0,own),"Taki sam wynik");
  assert.match(liveComparison(row(2.5,8),0,own),/\+2,5 kg/);
  assert.match(liveComparison(row(0,9),1,own),/brak porównania ciężaru/);
});

test("records use strict improvements, group them per session, recompute on edit, delete and restore",() => {
  const legacy = workout("old","2026-12-09",bench,[row(60,8),row(62.5,8)]);
  const recent = workout("new","2026-12-10",bench,[row(62.5,8),row(65,9),row(67.5,10)]);
  const histories = exerciseHistory([recent,legacy],bench.id);
  const { best,events } = recordsForExercise(bench,histories);
  assert.equal(best.get("weight").value,67.5);
  assert.equal(best.get("weight").previous,62.5);
  assert.equal(events.filter(item => item.kind==="weight").length,1);
  assert.ok(events.some(item => item.kind==="sessionVolume"));
  assert.equal(recordsForExercise(bench,histories.slice(1)).events.length,0);
  assert.equal(recordCatalog([legacy,recent],library)[0].events.length,events.length);
  const hits = liveRecords({...bench,sets:[row(62.5,8),row(62.5,10),row(200,20,{completed:false})]},histories.slice(1));
  assert.equal(hits.has(0),false);
  assert.ok(hits.get(1).length>=2);
  assert.equal(hits.has(2),false);
  const edited = editWorkout(recent,{date:"2026-12-10",seconds:"100",note:"",
    exercises:[[{weight:62.5,reps:8},{weight:65,reps:9,removed:true},{weight:67.5,reps:10,removed:true}]]});
  assert.equal(edited.exercises[0].sets.length,1);
  assert.equal(recordCatalog([legacy,edited],library)[0].events.length,0);
  assert.equal(recordCatalog([legacy],library)[0].events.length,0);
  assert.deepEqual(recordCatalog([legacy,recent],library)[0].events,recordCatalog([recent,legacy],library)[0].events);
  const simple = exerciseHistory([workout("p","2026-12-09",pushup,[row(0,8)])],pushup.id);
  assert.equal(liveRecords({...pushup,sets:[row(0,9)]},simple).get(0)[0].kind,"reps");
  assert.equal(liveRecords({...pushup,sets:[row(5,9)]},simple).get(0)[0].kind,"weight");
  assert.ok(!liveRecords({...pushup,sets:[row(5,9)]},simple).get(0).some(item=>item.kind==="estimate"));
});

test("all 72 exercises map by stable ID; legacy sessions count valid direct and supporting sets",() => {
  assert.equal(library.length,72);
  for (const exercise of library) {
    const data = exerciseMetadata({id:String(exercise.id)});
    assert.ok(data,exercise.name);
    assert.ok(data.primary.every(key=>Object.hasOwn(muscles,key)));
    assert.ok(data.secondary.every(key=>!data.primary.includes(key)));
  }
  const custom = {id:"custom",name:"Ćwiczenie własne",category:"Klatka"};
  const old = workout("old","2026-10-19",bench,[row(60,8),row(60,9),row(60,0),row(60,8,{skipped:true}),row(70,8,{completed:false})]);
  const recent = workout("new","2026-12-11",custom,[row(21,8)]);
  assert.equal(muscleActivity([old,recent],library,"2026-12-01","2026-12-12").totals.get("chest").direct,0);
  const all = muscleActivity([old,recent],library,"0000-00-00","2026-12-12");
  assert.equal(all.totals.get("chest").direct,2);
  assert.equal(all.totals.get("triceps").assist,2);
  assert.equal(all.unknown.length,1);
  assert.equal(all.totals.get("chest").sessions.size,1);
  const configured = {...custom,trainingMetadata:{movement:"press",kind:"compound",primary:["chest"],secondary:["chest","triceps"]}};
  const updated = muscleActivity([old,recent],[...library,configured],"0000-00-00","2026-12-12");
  assert.equal(updated.totals.get("chest").direct,3);
  assert.equal(updated.totals.get("triceps").assist,3);
  assert.equal(updated.unknown.length,0);
  assert.equal(rangeStart("week","2026-12-12"),"2026-12-07");
  assert.equal(rangeStart("7","2026-12-12"),"2026-12-06");
});

test("replacement prefers movement match and respects available equipment and confirmed rows",() => {
  const candidates = library.filter(item=>item.id!==bench.id);
  const ranked = replacementOptions(bench,candidates,[],{101:true});
  assert.deepEqual(ranked.slice(0,3).map(item=>item.exercise.id),[130,126,102]);
  assert.ok(!ranked.some(item=>item.exercise.id===101));
  assert.ok(replacementOptions(bench,candidates.filter(item=>item.equipment==="Maszyna"),[]).every(item=>item.exercise.equipment==="Maszyna"));
  const plan = {id:"plan",name:"Plan",exercises:[bench.id]};
  const session = createSession(plan,library,[]);
  session.exercises[0].sets[0] = row(82.5,5);
  const replacement = library.find(item=>item.id===130);
  const past = workout("last","2026-12-09",replacement,[row(27.5,12)]);
  const next = replaceSessionExercise(session,0,replacement,{sets:3,reps:10,rest:90},true,[past]);
  assert.equal(next.exercises[0].sets[0].weight,82.5);
  assert.equal(next.exercises[1].sets[0].weight,"27.5");
  assert.equal(next.exercises[1].sets[0].completed,false);
  assert.deepEqual(plan.exercises,[100]);
});

test("body analysis uses actual dates and available nutrition; reports share the derived records",() => {
  const data = {exercises:library,workouts:[workout("a","2026-12-06",bench,[row(60,8)]),workout("b","2026-12-12",bench,[row(65,9)])],
    measurements:[{date:"2026-11-18",weight:83,waist:90},{date:"2026-12-07",weight:82},
      {date:"2026-12-12",weight:81.5,waist:89},{date:"2026-12-15",weight:85}],
    mealEntries:[{date:"2026-12-11",kcal:1200,protein:100},{date:"2026-12-11",kcal:800},
      {date:"2026-12-12",kcal:1800,protein:110}]};
  const items = recordCatalog(data.workouts,library,exerciseHistoryIndex(data.workouts));
  const result = bodyPeriod(data,"2026-12-06","2026-12-12",items);
  assert.equal(result.workoutCount,2);
  assert.equal(result.weightPoints.length,2);
  assert.equal(result.weightPoints[0].average,null);
  assert.equal(result.weightPoints[1].average,81.75);
  assert.equal(result.measures.find(metric=>metric.key==="waist").change,-1);
  assert.equal(result.measures.find(metric=>metric.key==="chest"),undefined);
  assert.equal(result.nutrition[0].average,1900);
  assert.deepEqual(result.nutrition[1],{key:"protein",label:"Białko",unit:"g",mealDays:2,known:2,complete:1,average:105});
  assert.equal(result.nutrition[2].average,null);
  const report = reportData(data,{kind:"workout",workoutId:"b"});
  assert.ok(report.analysis.records.length>0);
  assert.equal(report.analysis.workoutCount,1);
  assert.equal(JSON.parse(JSON.stringify(report)).activity.totals.find(item => item.id === "chest").direct,1);
  assert.deepEqual(Object.keys(report.analysis.records[0].exercise).sort(),["id","name"]);
  assert.match(reportMarkdown(report),/Zaangażowanie mięśni/);
});
