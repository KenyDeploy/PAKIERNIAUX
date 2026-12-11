import { number } from "./training.js";

export function activeSeriesIndex(exercise) {
  const selected = exercise.activeSetIndex;
  if (Number.isInteger(selected) && exercise.sets[selected] && !exercise.sets[selected].completed && !exercise.sets[selected].skipped) return selected;
  return exercise.sets.findIndex(row => !row.completed && !row.skipped);
}

export function changeExerciseSeries(data, sessionId, exerciseId, exerciseIndex, transform) {
  const session = data.activeSession;
  if (!session || session.id !== sessionId || session.exercises[exerciseIndex]?.id !== exerciseId) throw new Error("Sesja zmieniła się. Otwórz ponownie ćwiczenie.");
  if (session.exercises[exerciseIndex].skipped) throw new Error("Cofnij pominięcie ćwiczenia, aby zmienić serię.");
  return { ...data, activeSession: { ...session, lastActivityAt: Date.now(), exercises: session.exercises.map((exercise, index) => index === exerciseIndex ? transform(exercise) : exercise) } };
}

export function selectSeries(exercise, index) {
  if (!exercise.sets[index] || exercise.sets[index].skipped) throw new Error("Nie znaleziono serii.");
  return { ...exercise, activeSetIndex: index };
}

export function updateSeriesField(exercise, index, field, value) {
  if (!exercise.sets[index] || !["weight", "reps", "rir"].includes(field)) throw new Error("Nieprawidłowe pole serii.");
  return { ...exercise, activeSetIndex: index, sets: exercise.sets.map((row, i) => i === index ? {
    ...row, [field]: value, ...(field === "reps" ? { repsSuggested: false } : {}), ...(field === "weight" ? { weightSuggested: false } : {}),
    completed: field === "rir" ? row.completed : false,
  } : row) };
}

export function seriesSuggestion(exercise, previous, index) {
  const historical = previous?.find((row,position) => (row.index ?? position + 1) === index + 1);
  const fallback = previous && exercise.sets.findLast((row,position) => position < index && row.completed && !row.skipped);
  return historical ? { row: historical, historical: true } : fallback ? { row: fallback, historical: false } : null;
}

export function appendSeries(exercise, previous) {
  const suggestion = seriesSuggestion(exercise,previous,exercise.sets.length)?.row;
  return { ...exercise, activeSetIndex: exercise.sets.length, sets: [...exercise.sets, {
    id: crypto.randomUUID(), weight: String(suggestion?.weight ?? ""), reps: String(suggestion?.reps ?? exercise.reps ?? 10),
    ...(suggestion?.weight != null ? { weightSuggested: true } : {}), repsSuggested: true, completed: false,
  }] };
}

export function canAppendSeries(exercise) {
  return !exercise.skipped && activeSeriesIndex(exercise) < 0;
}

export const seriesReference = (exercise, index) => ({ id: exercise.sets[index].id, index, signature: JSON.stringify(exercise.sets[index]) });
export const seriesNeedsConfirmation = row => Boolean(row.completed || (!row.weightSuggested && String(row.weight ?? "").trim()) ||
  (!row.repsSuggested && String(row.reps ?? "").trim()) || String(row.note ?? "").trim() || String(row.rir ?? "").trim());

export function removeSeries(exercise, reference, confirmed = false) {
  const index = reference.id != null ? exercise.sets.findIndex(row => row.id === reference.id) : reference.index;
  const row = exercise.sets[index];
  if (!row || JSON.stringify(row) !== reference.signature) throw new Error("Seria zmieniła się. Otwórz ponownie usuwanie.");
  if (seriesNeedsConfirmation(row) && !confirmed) throw new Error("Potwierdź usunięcie wykonanej lub wypełnionej serii.");
  const sets = exercise.sets.filter((_, i) => i !== index);
  const selected = exercise.activeSetIndex;
  return { ...exercise, sets, activeSetIndex: selected === index ? sets.findIndex(s => !s.completed && !s.skipped) : selected > index ? selected - 1 : selected };
}

export function confirmSeries(exercise, index) {
  if (!exercise.sets[index] || exercise.sets[index].skipped) throw new Error("Nie znaleziono serii.");
  const sets = exercise.sets.map((row, i) => {
    if (i !== index) return row;
    const rir = String(row.rir ?? "").trim() ? number(row.rir) : null;
    if (rir != null && (!Number.isInteger(rir) || rir < 0 || rir > 10)) throw new Error("RIR powinien wynosić od 0 do 10.");
    const { weightSuggested, ...values } = row;
    return { ...values, ...(rir != null || row.rir != null ? { rir } : {}), repsSuggested: false, completed: true };
  });
  let next = sets.findIndex((row, i) => i > index && !row.completed && !row.skipped);
  if (next < 0) next = sets.findIndex(row => !row.completed && !row.skipped);
  return { ...exercise, sets, activeSetIndex: next };
}

export function confirmPlannedSeries(exercise, index, previous, goal) {
  const completed = confirmSeries(exercise,index);
  const count = completed.sets.filter(row => row.completed && !row.skipped).length;
  if (exercise.sets[index].completed || activeSeriesIndex(completed) >= 0 || count >= (Number(goal) || 1)) return completed;
  return appendSeries(completed,previous);
}

export function steppedSeriesValue(value, field, direction, weightStep = 2.5) {
  const current = String(value ?? "").trim() === "" ? 0 : number(value);
  if (!Number.isFinite(current) || current < 0 || (field === "reps" && !Number.isInteger(current))) throw new Error("Wpisz poprawną liczbę przed użyciem przycisków ±.");
  const next = Math.max(field === "weight" ? 0 : 1, Math.round((current + direction * (field === "weight" ? weightStep : 1)) * 100) / 100);
  return String(next).replace(".", ",");
}
