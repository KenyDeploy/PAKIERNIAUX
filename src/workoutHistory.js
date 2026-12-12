import { dateKey, number, planName } from "./training.js";
import { performedSet } from "./exerciseHistory.js";

export const MAX_WORKOUT_SECONDS = 6 * 60 * 60;
export const durationForStats = workout => {
  const duration = workout.durationSeconds;
  return workout.durationStatus !== "review" && Number.isFinite(duration) && duration >= 0
    && (duration <= MAX_WORKOUT_SECONDS || workout.durationStatus === "verified") ? duration : null;
};
export function formatWorkoutDuration(seconds) {
  const rounded = Math.round(seconds);
  const minutes = Math.floor(rounded / 60);
  const remaining = rounded % 60;
  return minutes ? minutes + " min" + (remaining ? " " + remaining + " s" : "") : remaining + " s";
}
export const durationLabel = workout => durationForStats(workout) == null
  ? workout.durationSeconds == null ? "Brak czasu" : "Czas do weryfikacji"
  : formatWorkoutDuration(workout.durationSeconds);

export function attendanceData(data) {
  if (Array.isArray(data.manualCompletedDays)) return data;
  const recorded = new Set(data.workouts.map(workout => dateKey(workout.completedAt)));
  return {
    ...data,
    manualCompletedDays: data.completedDays.filter(day => !recorded.has(day)),
    legacyAttendanceDays: data.completedDays.filter(day => recorded.has(day)),
  };
}

export function withHistory(data, workouts, manualCompletedDays = data.manualCompletedDays) {
  const manual = [...new Set(manualCompletedDays || [])];
  return { ...data, workouts, manualCompletedDays: manual, completedDays: [...new Set([...manual, ...workouts.map(workout => dateKey(workout.completedAt))])] };
}

export function historyRows(workouts, manual, filter) {
  const rows = workouts.map(workout => ({ workout, id: workout.id, date: dateKey(workout.completedAt), title: planName(workout.plan?.name || "Trening") }));
  const dates = new Set(rows.map(row => row.date));
  const manualRows = [...new Set(manual)].filter(day => !dates.has(day) || filter === "manual")
    .map(date => ({ date, id: `manual-${date}`, title: "Trening oznaczony ręcznie" }));
  return [...(filter === "manual" ? [] : rows), ...(filter === "results" ? [] : manualRows)]
    .sort((a, b) => b.date.localeCompare(a.date) || (b.workout?.completedAt || 0) - (a.workout?.completedAt || 0));
}

export function editWorkout(previous, values) {
  const [year, month, day] = values.date.split("-").map(Number);
  const completed = new Date(previous.completedAt);
  if (dateKey(completed) !== values.date) completed.setFullYear(year, month - 1, day);
  if (dateKey(completed) !== values.date) throw new Error("Podaj poprawną datę.");
  const durationSeconds = values.preserveTime ? previous.durationSeconds : values.seconds === "" ? null : number(values.seconds);
  if (!values.preserveTime && durationSeconds !== null && (!Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > MAX_WORKOUT_SECONDS)) {
    throw new Error("Podaj czas od 0 do 21 600 sekund albo pozostaw puste pole.");
  }
  const exercises = previous.exercises.map((exercise, exerciseIndex) => ({
    ...exercise,
    sets: exercise.sets.flatMap((set, index) => {
      const { weight, reps, rir, removed } = values.exercises[exerciseIndex][index];
      if (removed) return [];
      const load = String(weight ?? "").trim() ? number(weight) : null;
      const repetitions = number(reps);
      const reserve = String(rir ?? "").trim() ? number(rir) : null;
      if ((load !== null && (!Number.isFinite(load) || load < 0)) || !Number.isInteger(repetitions) || repetitions < 1
        || (reserve !== null && (!Number.isInteger(reserve) || reserve < 0 || reserve > 10))) throw new Error("Sprawdź ciężar, powtórzenia i RIR.");
      return [{ ...set, weight: load, reps: repetitions, rir: reserve, seriesNumber:set.seriesNumber ?? index+1 }];
    }),
  }));
  const recorded = exercises.flatMap(exercise => exercise.skipped ? [] : exercise.sets.map(performedSet).filter(Boolean));
  if (!recorded.length) throw new Error("Zachowaj przynajmniej jedną zatwierdzoną serię lub usuń cały trening w Historii.");
  const completedAt = completed.getTime();
  return { ...previous, exercises, completedAt, startedAt: completedAt - (durationSeconds ?? 0) * 1000,
    durationSeconds, durationStatus: values.preserveTime ? previous.durationStatus : durationSeconds == null ? "missing" : "verified",
    rawDurationSeconds: previous.rawDurationSeconds ?? previous.durationSeconds,
    note: values.note.trim(), volume: recorded.reduce((sum,set) => sum + (set.weight ?? 0) * set.reps,0) };
}
