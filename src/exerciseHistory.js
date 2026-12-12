import { number } from "./training.js";

export function performedSet(row, index) {
  if (row?.completed !== true || row.skipped) return null;
  const reps = number(row.reps);
  if (!Number.isInteger(reps) || reps < 1) return null;
  const weight = row.weight == null || String(row.weight).trim() === "" ? null : number(row.weight);
  if (weight !== null && (!Number.isFinite(weight) || weight < 0)) return null;
  const rir = row.rir == null || String(row.rir).trim() === "" ? null : number(row.rir);
  return { index: row.seriesNumber ?? index + 1, weight, reps,
    ...(Number.isFinite(row.confirmedAt) ? { confirmedAt:row.confirmedAt } : {}),
    ...(Number.isInteger(rir) && rir >= 0 && rir <= 10 ? { rir } : {}), ...(row.note ? { note: row.note } : {}) };
}

// Read-only projection of saved workouts. Never changes training drafts or persistence.
export function workoutTimestamp(workout) {
  const date = typeof workout.completedAt === "number" ? workout.completedAt
    : typeof workout.completedAt === "string" && workout.completedAt.trim() ? Date.parse(workout.completedAt) : NaN;
  return date > 0 && Number.isFinite(new Date(date).getTime()) ? date : null;
}

export function exerciseHistory(workouts, exerciseId) {
  const key = String(exerciseId);
  return exerciseHistoryIndex(workouts,key).get(key) || [];
}

export function exerciseHistoryIndex(workouts, onlyId) {
  const histories = new Map();
  for (const workout of workouts) {
    const date = workoutTimestamp(workout);
    if (date === null) continue;
    const groups = new Map();
    for (const exercise of workout.exercises || []) {
      const key = String(exercise.id);
      if (exercise.skipped || (onlyId != null && onlyId !== key)) continue;
      const sets = (exercise.sets || []).map(performedSet).filter(Boolean);
      if (!sets.length) continue;
      const session = groups.get(key) || { sessionId:workout.id, date, sets:[], durationSeconds:0,
        ...(workout.plan?.name ? { plan:{name:workout.plan.name} } : {}) };
      session.sets = session.sets.concat(sets);
      if (exercise.note) session.notes = [...(session.notes || []),exercise.note];
      const duration = exercise.durationSeconds;
      session.durationSeconds = session.durationSeconds != null && Number.isFinite(duration) && duration >= 0
        ? session.durationSeconds + duration : null;
      groups.set(key,session);
    }
    for (const [key,session] of groups) {
      session.volume = session.sets.reduce((sum,row) => sum + (row.weight == null ? 0 : row.weight * row.reps),0);
      session.missingLoad = session.sets.some(row => row.weight === null);
      session.hasLoad = session.sets.some(row => row.weight !== null);
      if (!histories.has(key)) histories.set(key,[]);
      histories.get(key).push(session);
    }
  }
  for (const sessions of histories.values()) sessions.sort((a,b) => b.date - a.date);
  return histories;
}

const format = value => value.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
export function historySetLabel(row) {
  if (row.weight === null) return `${row.reps} powt. · bez zapisanego ciężaru`;
  if (row.weight === 0) return `${row.reps} powt. · bez dodatkowego obciążenia`;
  return `${format(row.weight)} kg × ${row.reps}`;
}

export function historyVolumeLabel(session) {
  if (!session.hasLoad) return "Brak zapisanego obciążenia do obliczenia objętości w kg";
  return `${session.missingLoad ? "Objętość serii z zapisanym ciężarem" : "Całkowita objętość"}: ${format(session.volume)} kg`;
}
