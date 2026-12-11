import { workoutElapsedSeconds } from "./trainingClock.js";

export function dateKey(value = new Date()) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const number = value => Number(String(value).replace(",", "."));
export const planName = name => ({ "Upper Body Power": "Góra ciała — siła", "Lower Body Strength": "Dół ciała — siła" })[name] || name;
export const validSet = row => String(row.weight ?? "").trim() !== "" && Number.isFinite(number(row.weight)) && number(row.weight) >= 0 && Number.isInteger(number(row.reps)) && number(row.reps) > 0;
export function trainingAttendance(workouts, completedDays) {
  const sessionDays = new Set(workouts.map(w => dateKey(w.completedAt)));
  const manualDays = [...new Set(completedDays)].filter(day => !sessionDays.has(day));
  return { dates: [...new Set([...sessionDays, ...manualDays])].sort(), manualDays, count: workouts.length + manualDays.length };
}
export const volume = rows => rows.reduce((sum, row) => sum + (row.completed ? number(row.weight) * number(row.reps) : 0), 0);
export function lastExercise(workouts, id) {
  return [...workouts].sort((a, b) => new Date(b.completedAt || b.startedAt) - new Date(a.completedAt || a.startedAt))
    .flatMap(workout => workout.exercises.filter(e => String(e.id) === String(id) && !e.skipped).map(e => ({ ...e, date: workout.completedAt })))
    .find(e => e.sets.some(s => s.completed && !s.skipped));
}
export function createSession(plan, exercises, workouts, now = Date.now()) {
  const selected = plan.exercises.map(id => exercises.find(e => e.id === id)).filter(Boolean);
  if (!selected.length) return null;
  return {
    id: crypto.randomUUID(), plan: { ...plan, exercises: selected.map(e => e.id) },
    startedAt: now, lastActivityAt: now, index: 0,
    exercises: selected.map(exercise => {
      const last = lastExercise(workouts, exercise.id)?.sets.find((row,index) => (row.seriesNumber ?? index + 1) === 1 && row.completed && !row.skipped && Number.isInteger(number(row.reps)) && number(row.reps)>0);
      const target = plan.targets?.[exercise.id] || exercise;
      return { ...exercise, targetSets: target.sets || 3, reps: target.reps, rest: target.rest ?? 90,
        ...(target.repsMax ? { repsMax: target.repsMax } : {}),
        sets: [{ id: crypto.randomUUID(), weight: String(last?.weight ?? ""),
          reps: String(last?.reps ?? target.reps ?? 10), ...(last?.weight != null && String(last.weight).trim() ? { weightSuggested: true } : {}), repsSuggested: true, completed: false }] };
    }),
  };
}
export function completeSession(session, now = Date.now()) {
  const exercises = session.exercises.filter(e => !e.skipped).map(e => {
    // Keep the image in the library, not duplicated in every completed workout.
    const { customPhoto, ...snapshot } = e;
    return { ...snapshot, sets: e.sets.flatMap((row,index) => row.completed && !row.skipped && validSet(row) ? [{...row,seriesNumber: index + 1}] : []) };
  }).filter(e => e.sets.length);
  if (!exercises.length) return null;
  return { ...session, exercises, completedAt: now,
    skippedExercises: session.exercises.filter(exercise => exercise.skipped).map(({ id, name }) => ({ id, name })),
    durationSeconds: workoutElapsedSeconds(session, now),
    volume: exercises.reduce((sum, e) => sum + volume(e.sets), 0) };
}
export function measurementChange(measurements, key) {
  const valid = measurements.filter(m => m[key] != null && Number.isFinite(Number(m[key])));
  return { latest: valid[0]?.[key] ?? null, previous: valid[1]?.[key] ?? null,
    delta: valid.length > 1 ? Number((valid[0][key] - valid[1][key]).toFixed(1)) : null,
    previousDate: valid[1]?.date };
}
export function weekDates(now = new Date()) {
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return dateKey(d); });
}
export function currentStreak(days, now = new Date()) {
  const unique = new Set(days); const d = new Date(now);
  if (!unique.has(dateKey(d))) d.setDate(d.getDate() - 1);
  let count = 0;
  while (unique.has(dateKey(d))) { count++; d.setDate(d.getDate() - 1); }
  return count;
}
export function normalizeData(saved = {}, defaults) {
  const data = { ...defaults, ...saved, schemaVersion: 2 };
  // Only a genuinely empty snapshot is new. Never force setup on legacy accounts.
  if (Object.keys(saved).length === 0) data.bodySetup = { status: "pending" };
  for (const key of ["plans", "exercises", "measurements", "workouts", "completedDays", "mealEntries", "mealFavourites", "progressPhotos", "progressPhotoDeletes"]) {
    if (!Array.isArray(data[key])) data[key] = defaults[key] || [];
  }
  data.plans = data.plans.filter(Boolean).map(p => ({ ...p, exercises: Array.isArray(p.exercises) ? p.exercises : [] }));
  data.exercises = data.exercises.filter(Boolean).map(e => ({ ...e, name: e.name || (e.id === 1 ? "Wyciskanie hantli na skosie" : "Ćwiczenie"), rest: e.rest ?? 90 }));
  // One-time additive catalogue upgrade; preserve existing IDs, settings and custom exercises.
  // Once upgraded, intentionally deleted catalogue entries stay deleted.
  if (saved.catalogVersion !== 2 && data.exercises.length) {
    const missing = (defaults.exercises || []).filter(e => !data.exercises.some(existing => existing.id === e.id || existing.name === e.name));
    data.exercises = [...data.exercises, ...missing];
  }
  data.catalogVersion = 2;
  data.exercises = data.exercises.map(e => e.id === 115 && e.name === "Hip thrust" ? { ...e, name: "Unoszenie bioder ze sztangą" } : e.id === 118 && e.name === "Face pull" ? { ...e, name: "Przyciąganie liny do twarzy" } : e);
  // Legacy day numbers have no month/year. Preserve them separately rather than inventing dates.
  data.legacyCompletedDays = saved.legacyCompletedDays || data.completedDays.filter(d => typeof d === "number");
  data.completedDays = data.completedDays.filter(d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d));
  data.waterByDate = saved.waterByDate || {};
  data.legacyMeasurements = saved.legacyMeasurements || data.measurements.filter(m => !/^\d{4}-\d{2}-\d{2}$/.test(m.date));
  data.measurements = data.measurements.filter(m => /^\d{4}-\d{2}-\d{2}$/.test(m.date));
  return data;
}
