import { createSession } from "./training.js";
import { appendSeries, seriesNeedsConfirmation } from "./activeSeries.js";

// Discarding destroys the whole draft, including results in skipped exercises.
export const confirmedSessionSetCount = session => (session?.exercises || []).reduce((sum, exercise) => sum + (exercise.sets || []).filter(row => row?.completed).length, 0);

export function discardStartedSession(data, expectedId, confirmed = false) {
  if (!data.activeSession || data.activeSession.id !== expectedId) throw new Error("Sesja zmieniła się. Otwórz ponownie podsumowanie.");
  if (confirmedSessionSetCount(data.activeSession) > 0 && !confirmed) throw new Error("Potwierdź usunięcie całego rozpoczętego treningu.");
  return { ...data, activeSession: null };
}

export function sessionTargets(values) {
  const limits = { sets: [1, 50], reps: [1, 1000], rest: [0, 3600] };
  return Object.fromEntries(Object.entries(limits).map(([key, [min, max]]) => {
    const value = Number(values[key]);
    if (values[key] == null || String(values[key]).trim() === "" || !Number.isInteger(value) || value < min || value > max) {
      throw new Error("Podaj pełne liczby: serie 1–50, powtórzenia 1–1000, przerwa 0–3600 s.");
    }
    return [key, value];
  }));
}

export const hasSessionSets = exercise => exercise.sets.some(seriesNeedsConfirmation);

function rebuild(session, exercises, index = session.index) {
  return { ...session, exercises, index, plan: { ...session.plan, exercises: exercises.map(e => e.id) } };
}

function freshExercise(session, exercise, values, workouts = []) {
  const targets = sessionTargets(values);
  const entry = createSession({ ...session.plan, exercises: [exercise.id], targets: { [exercise.id]: targets } }, [exercise], workouts).exercises[0];
  return { ...entry, targetSets: targets.sets, skipped: false };
}

export function addSessionExercise(session, exercise, values, workouts) {
  if (session.exercises.some(e => String(e.id) === String(exercise.id))) throw new Error("To ćwiczenie jest już w tym treningu. Wybierz je z menu lub dodaj kolejną serię.");
  return rebuild(session, [...session.exercises, freshExercise(session, exercise, values, workouts)], session.exercises.length);
}

export function replaceSessionExercise(session, index, exercise, values, confirmed = false, workouts) {
  const current = session.exercises[index];
  if (!current) throw new Error("Nie znaleziono ćwiczenia w rozpoczętym treningu.");
  if (session.exercises.some(e => String(e.id) === String(exercise.id))) throw new Error("To ćwiczenie jest już w tym treningu. Wybierz inne.");
  if (hasSessionSets(current) && !confirmed) throw new Error("Potwierdź zamianę ćwiczenia.");
  const replacement = { ...freshExercise(session, exercise, values, workouts), swapFrom: current.name };
  if (current.sets.some(row => row.completed)) {
    const exercises = [...session.exercises];
    exercises.splice(index + 1, 0, replacement);
    return rebuild(session, exercises, index + 1);
  }
  return rebuild(session, session.exercises.map((e, i) => i === index ? replacement : e), index);
}

export function skipSessionExercise(session, index, skipped) {
  if (!session.exercises[index]) throw new Error("Nie znaleziono ćwiczenia w rozpoczętym treningu.");
  // Preserve the original rows for undo. Completion excludes the entire skipped entry.
  return { ...session, exercises: session.exercises.map((e, i) => i === index ? { ...e, skipped } : e) };
}

export function removeSessionExercise(session, index, confirmed = false) {
  const exercise = session.exercises[index];
  if (!exercise) throw new Error("Nie znaleziono ćwiczenia w rozpoczętym treningu.");
  if (!confirmed) throw new Error("Potwierdź usunięcie ćwiczenia i jego serii z bieżącego treningu.");
  const exercises = session.exercises.filter((_, i) => i !== index);
  const nextIndex = session.index > index ? session.index - 1 : Math.min(session.index, exercises.length - 1);
  return rebuild(session, exercises, Math.max(0, nextIndex));
}

export function editSessionTargets(session, index, values) {
  const targets = sessionTargets(values);
  if (!session.exercises[index]) throw new Error("Nie znaleziono ćwiczenia w rozpoczętym treningu.");
  return { ...session, exercises: session.exercises.map((e, i) => i === index ? {
    ...e, targetSets: targets.sets, reps: targets.reps, rest: targets.rest,
    // Goals are informational; changing them never creates or removes actual rows.
    sets: e.sets,
  } : e) };
}

export function addSessionSet(session, index, previous) {
  const exercise = session.exercises[index];
  if (!exercise || exercise.skipped) throw new Error("Cofnij pominięcie ćwiczenia, aby dodać serię.");
  return { ...session, exercises: session.exercises.map((e, i) => i === index ? appendSeries(e, previous) : e) };
}
