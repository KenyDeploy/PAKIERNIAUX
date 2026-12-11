import test from "node:test";
import assert from "node:assert/strict";
import { canAppendSeries, seriesSuggestion } from "../src/activeSeries.js";
import { exerciseChartPoints } from "../src/chartData.js";
import { exerciseHistory } from "../src/exerciseHistory.js";
import { completeSession } from "../src/training.js";
import { durationForStats, durationLabel, formatWorkoutDuration } from "../src/workoutHistory.js";
import { sessionProgress, sessionTotals } from "../src/workoutSession.js";

test("records a 48 s workout with five real series and six planned without filling the target", () => {
  const startedAt = 100000;
  const sets = (weight,reps,count) => Array.from({length:count}, (_, index) => ({id:"set-"+index,weight,reps,completed:true}));
  const session = {id:"session",startedAt,pausedDurationMs:5000,exercises:[
    {id:101,targetSets:3,sets:sets(88,10,2)},
    {id:6,targetSets:3,sets:sets(5,12,3)},
  ]};
  const saved = completeSession(session,startedAt+53000);
  assert.equal(durationLabel(saved),"48 s");
  assert.equal(saved.volume,1940);
  assert.deepEqual(sessionTotals(saved),{sets:5,reps:56,volume:1940,exercises:2,drafts:0});
  assert.equal(sessionProgress(session).target,6);
  assert.equal(formatWorkoutDuration(755),"12 min 35 s");
  const anomaly = {...saved,durationSeconds:33887,durationStatus:"review"};
  assert.equal(durationForStats(anomaly),null);
  assert.equal(durationLabel(anomaly),"Czas do weryfikacji");
});

test("series comparison uses matching reps and original series numbers, preserving notes and RIR", () => {
  const complete = (weight,reps,extra={}) => ({weight,reps,completed:true,...extra});
  const session = {id:"bench",startedAt:100000,exercises:[
    {id:101,targetSets:3,note:"Ustawienie ławki",sets:[
      {weight:"",reps:10,completed:false},
      complete(88,10,{rir:2,note:"Kontrola techniki"}),
    ]},
  ]};
  const current = completeSession(session,148000);
  const old = {id:"old",completedAt:105000,exercises:[{id:101,sets:[complete(86,10),complete(92,8)]}]};
  const sessions = exerciseHistory([current,old],"101");
  assert.deepEqual(exerciseChartPoints(sessions,"weight",10).map(point=>point.value),[86,88]);
  assert.deepEqual(exerciseChartPoints(sessions,"weight",8).map(point=>point.value),[92]);
  assert.equal(sessions[0].sets[0].index,2);
  assert.equal(sessions[0].sets[0].rir,2);
  assert.equal(sessions[0].sets[0].note,"Kontrola techniki");
  assert.deepEqual(sessions[0].notes,["Ustawienie ławki"]);
  assert.equal(canAppendSeries(session.exercises[0]),false);
  assert.equal(canAppendSeries(current.exercises[0]),true);
  assert.equal(seriesSuggestion(session.exercises[0],sessions[0].sets,1).row.weight,88);
  assert.equal(seriesSuggestion(session.exercises[0],sessions[0].sets,0),null);
});

