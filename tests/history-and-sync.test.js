import assert from "node:assert/strict";
import test from "node:test";
import { mergeSnapshots, snapshotPatch } from "../src/snapshotMerge.js";
import { attendanceData, durationForStats, editWorkout, withHistory } from "../src/workoutHistory.js";
import { idleWorkoutSince, reviewWorkoutClock, workoutElapsedSeconds } from "../src/trainingClock.js";
import { sessionProgress } from "../src/workoutSession.js";

test("confirmed sets determine progress and an idle clock is corrected without deleting the session", () => {
  const session = { startedAt: 1000, exercises: [{ targetSets: 2, sets: [{ weight: 20, reps: 12, completed: false }] }] };
  assert.equal(sessionProgress(session).percent, 0);
  session.exercises[0].sets[0].completed = true;
  assert.equal(sessionProgress(session).percent, 50);
  const now = 12 * 60 * 60 * 1000;
  assert.equal(idleWorkoutSince(session, now), 1000);
  const reviewed = reviewWorkoutClock(session, { now, minutes: "45" });
  assert.equal(workoutElapsedSeconds(reviewed, now), 2700);
  assert.equal(idleWorkoutSince(reviewed, now), null);
  assert.equal(reviewed.exercises, session.exercises);
});

test("editing history recomputes volume, preserves raw legacy time and separates independent attendance", () => {
  const completedAt = new Date("2026-12-10T18:00:00").getTime();
  const workout = { id: "one", completedAt, durationSeconds: 33887 * 60,
    exercises: [{ id: 1, sets: [{ id: 1, weight: 20, reps: 10, completed: true }] }] };
  assert.equal(durationForStats(workout), null);
  const edited = editWorkout(workout, { date: "2026-12-11", seconds: "3600", note: "Wpis",
    exercises: [[{ weight: "22,5", reps: "12", rir: "2" }]] });
  assert.equal(edited.rawDurationSeconds, workout.durationSeconds);
  assert.equal(edited.volume, 270);
  assert.equal(edited.exercises[0].sets[0].rir, 2);
  const initial = attendanceData({ workouts: [workout], completedDays: ["2026-12-10", "2026-12-12"] });
  assert.deepEqual(initial.legacyAttendanceDays, ["2026-12-10"]);
  const independent = withHistory(initial, [workout], ["2026-12-10", "2026-12-12"]);
  assert.deepEqual(withHistory(independent, []).completedDays, ["2026-12-10", "2026-12-12"]);
});

test("combines edits to different records and requires a decision for an edit to a deleted record", () => {
  const base = { workouts: [{ id: "x", note: "original" }], waterByDate: { first: 1 } };
  const local = { ...base, workouts: [], waterByDate: { ...base.waterByDate, local: 1 } };
  const remote = { ...base, workouts: [{ id: "x", note: "changed" }, { id: "y", note: "new" }], waterByDate: { ...base.waterByDate, remote: 2 } };
  assert.deepEqual(mergeSnapshots(base, local, remote).conflicts, ["workouts / x"]);
  const merged = mergeSnapshots(base, local, remote, "local").data;
  assert.deepEqual(merged.workouts, [{ id: "y", note: "new" }]);
  assert.deepEqual(merged.waterByDate, { first: 1, local: 1, remote: 2 });
  assert.deepEqual(snapshotPatch({ a: { x: 1, y: 2 }, z: [] }, { a: { y: 2, x: 1 }, z: [{ id: 5 }] }),
    { set: { z: [{ id: 5 }] }, remove: [] });
});
