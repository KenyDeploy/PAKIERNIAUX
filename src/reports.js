import { allBodyMetrics, bodyNumber } from "./bodyMeasurements.js";
import { exerciseHistory, historySetLabel } from "./exerciseHistory.js";
import { foodFields, foodFormat, foodTotals, shiftDay } from "./nutrition.js";
import { dateKey, planName, weekDates } from "./training.js";
import { durationForStats, durationLabel } from "./workoutHistory.js";

const label = { workout: "Raport treningowy", day: "Raport dzienny", week: "Raport tygodniowy", month: "Raport miesięczny" };
const inline = (value = "") => String(value).replace(/[\r\n]+/g, " ").trim();
const safeSets = workout => workout.exercises.map(exercise => ({
  id: exercise.id, name: exercise.name, notes: exercise.note, swapFrom: exercise.swapFrom,
  sets: exercise.sets.filter(row => row.completed && !row.skipped).map(row => ({
    weight: row.weight ?? null, reps: row.reps, rir: row.rir ?? null, note: row.note,
  })),
}));
export function reportData(data, { kind = "day", day = dateKey(), workoutId, final = false }) {
  const all = [...data.workouts].sort((a,b) => new Date(b.completedAt) - new Date(a.completedAt));
  const selected = all.find(row => row.id === workoutId) || all[0];
  const from = kind === "week" ? weekDates(new Date(`${day}T12:00:00`))[0]
    : kind === "month" ? day.slice(0,7) + "-01" : kind === "workout" && selected ? dateKey(selected.completedAt) : day;
  const to = kind === "week" ? shiftDay(from,6) : kind === "month" ? dateKey(new Date(Number(from.slice(0,4)), Number(from.slice(5,7)), 0))
    : kind === "workout" ? from : day;
  const inside = date => date >= from && date <= to;
  const sessions = (kind === "workout" ? selected ? [selected] : [] : all.filter(row => inside(dateKey(row.completedAt)))).map(row => ({
    id: row.id, plan: planName(row.plan?.name || "Trening"), date: dateKey(row.completedAt), duration: durationLabel(row),
    durationSeconds: durationForStats(row), note: row.note, checkIn: row.checkIn, skipped: row.skippedExercises || [],
    exercises: safeSets(row).map(exercise => ({
      ...exercise, previous: exerciseHistory(all.filter(other => new Date(other.completedAt) < new Date(row.completedAt)), exercise.id)[0] || null,
    })),
  }));
  const meals = (data.mealEntries || []).filter(row => inside(row.date));
  const mealDates = [...new Set(meals.map(row => row.date))].sort();
  const manual = (data.manualCompletedDays || []).filter(inside).filter(date => !sessions.some(row => row.date === date));
  const measured = data.measurements.filter(row => inside(row.date)).map(row => ({
    date: row.date, note: row.note, metrics: allBodyMetrics.flatMap(metric => {
      const value = bodyNumber(row, metric.key);
      return value == null ? [] : [{ ...metric, value }];
    }),
  }));
  const dayCount = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  return { kind, title: label[kind], final: kind === "day" ? final : null, from, to, dayCount,
    sessions, manual, measured, mealDates, meals, nutrition: foodTotals(meals) };
}
const setLabel = row => `${historySetLabel(row)}${row.rir != null ? ` · RIR ${row.rir}` : ""}${row.note ? ` · ${inline(row.note)}` : ""}`;

export function reportMarkdown(report) {
  return [
    `# ${report.title}${report.final == null ? "" : report.final ? " (końcowy)" : " (częściowy)"}`,
    report.from === report.to ? report.from : `${report.from} – ${report.to}`,
    "", "## Trening", `Sesje z wynikami: ${report.sessions.length}. Dni oznaczone ręcznie: ${report.manual.length}.`,
    ...report.manual.map(day => `- ${day} · wpis ręczny`),
    ...report.sessions.flatMap(session => [
      `### ${session.date} · ${inline(session.plan)}`, session.duration,
      ...session.exercises.flatMap(exercise => [
        `- ${inline(exercise.name)}${exercise.swapFrom ? ` (zamiana za ${inline(exercise.swapFrom)})` : ""}: ${exercise.sets.map(setLabel).join(" / ")}`,
        ...(exercise.previous ? [`  - Poprzednio ${dateKey(exercise.previous.date)}: ${exercise.previous.sets.map(historySetLabel).join(" / ")}`] : []),
        ...(exercise.notes ? [`  - Notatka ćwiczenia: ${inline(exercise.notes)}`] : []),
      ]),
      ...(session.note ? [`Notatka treningu: ${inline(session.note)}`] : []),
      ...Object.entries(session.checkIn || {}).flatMap(([key,value]) => value ? [`${({ feeling:"Samopoczucie",sleep:"Sen",energy:"Energia",difficulty:"Trudność" })[key] || key}: ${inline(value)}`] : []),
      ...session.skipped.map(item => `- Pominięto: ${inline(item.name || item)}`),
    ]),
    "", "## Żywienie", `Dni z wpisami: ${report.mealDates.length} / ${report.dayCount}.`,
    ...foodFields.map(([key,title,unit]) => {
      const { value, missing, known } = report.nutrition[key];
      return `- ${title}: ${foodFormat(value)} ${unit}${missing ? ` · brak w ${missing} wpisach` : ""}${known && report.dayCount > 1 ? ` · dni z daną wartością: ${new Set(report.meals.filter(row => row[key] != null).map(row => row.date)).size}` : ""}`;
    }),
    ...report.mealDates.flatMap(date => [`### ${date}`, ...report.meals.filter(row => row.date === date).map(row =>
      `- ${row.time || ""} ${inline(row.name)} · ${foodFormat(row.kcal)} kcal · B ${foodFormat(row.protein)} · W ${foodFormat(row.carbs)} · T ${foodFormat(row.fat)} g${row.note ? ` · ${inline(row.note)}` : ""}`)]),
    "", "## Pomiary",
    ...report.measured.map(row => `- ${row.date}: ${row.metrics.map(metric => `${metric.label} ${foodFormat(metric.value)} ${metric.unit}`).join(" · ")}${row.note ? ` · ${inline(row.note)}` : ""}`),
    ...(!report.measured.length ? ["Brak pomiarów w tym okresie."] : []),
  ].join("\n");
}

export function downloadText(contents, name, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
