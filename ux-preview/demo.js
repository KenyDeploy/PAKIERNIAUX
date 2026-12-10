import { starterExercises, catalog } from "../src/catalog.js";
import { createSession, completeSession } from "../src/training.js";

export const demoDay = "2026-12-10";
export const library = [...starterExercises, ...catalog];
export const planFixtures = [
  { id: 1, name: "FBW A", duration: "45 min", exercises: [1, 2, 3], targets: { 1: { sets: 3, reps: 12, rest: 90 } } },
  { id: 2, name: "FBW B", duration: "50 min", exercises: [4, 5, 6] },
  { id: 3, name: "FBW C", duration: "45 min", exercises: [3, 5, 2] },
];
export const measurementFixtures = [
  { id: "m2", date: demoDay, weight: 82.4, waist: 88, chest: 105, shoulders: 119, hips: 96, bicepsLeft: 37, bicepsRight: 37.5, thighLeft: 59, thighRight: 59.5, calfLeft: 38, calfRight: 38 },
  { id: "m1", date: "2026-12-03", weight: 83.1, waist: 90, chest: 104, shoulders: 118, hips: 96, bicepsLeft: 36.5, bicepsRight: 37, thighLeft: 59, thighRight: 59, calfLeft: 37.5, calfRight: 38 },
];

function builtWorkout(id, date, duration, results) {
  const end = new Date(`${date}T18:00:00`).getTime();
  const session = createSession(planFixtures[0], library, [], end - duration * 60000);
  session.id = id;
  for (const exercise of session.exercises) {
    exercise.sets = (results[exercise.id] || []).map(([weight, reps], index) => ({
      id: `${id}-${exercise.id}-${index}`, weight, reps, completed: true,
    }));
  }
  return completeSession(session, end);
}

export const workoutFixtures = [
  builtWorkout("w3", "2026-12-08", 48, { 1: [[20, 12], [22.5, 10], [25, 8]], 2: [[50, 12], [50, 10], [50, 10]] }),
  builtWorkout("w2", "2026-12-01", 46, { 1: [[20, 10], [20, 10], [22.5, 8]] }),
  builtWorkout("w1", "2026-11-24", 44, { 1: [[17.5, 12], [17.5, 10], [20, 8]] }),
];
export const manualDays = ["2026-12-09", "2026-12-05"];
export const baselineFixture = {
  plans: planFixtures, workouts: workoutFixtures, exercises: library, measurements: measurementFixtures,
  preferences: { theme: "lime" }, completedDays: manualDays, waterByDate: { [demoDay]: 1.25 },
  bodyProfile: { model: "male" }, catalogVersion: 2, activeSession: null,
};
export const mealsFixture = [
  { id: "f1", name: "Owsianka proteinowa", kcal: 520, b: 35, w: 68, t: 12, time: "07:45" },
  { id: "f2", name: "Kurczak z ryżem", kcal: 650, b: 48, w: 80, t: 15, time: "12:30" },
  { id: "f3", name: "Skyr z bananem", kcal: 230, b: 22, w: 31, t: 2, time: "15:20" },
];
export const dateLabel = day => day.split("-").reverse().join(".");
export const fmt = value => value == null ? "—" : value.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
