import { exerciseHistoryIndex, performedSet } from "./exerciseHistory.js";

export const recordLabels = {
  weight: "Ciężar", reps: "Powtórzenia przy danym ciężarze", setVolume: "Objętość serii",
  sessionVolume: "Objętość ćwiczenia w sesji", estimate: "Szacowane 1RM",
};
const comparableEquipment = new Set(["Sztanga", "Hantle", "Suwnica Smitha"]);
export const supportsEstimate = exercise => comparableEquipment.has(exercise?.equipment);
const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
export const resultNumber = value => value.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
const signed = value => (value > 0 ? "+" : value < 0 ? "−" : "") + resultNumber(Math.abs(value));
const unit = kind => kind === "reps" ? "powt." : "kg";
export const recordValue = ({ kind, value }) => `${resultNumber(value)} ${unit(kind)}`;
export const recordDelta = ({ kind, change }) => `${signed(change)} ${unit(kind)}`;
const sequence = (a,b) => (a.confirmedAt ?? 0) - (b.confirmedAt ?? 0) || a.index - b.index;

export function liveComparison(row, index, preceding) {
  const saved = performedSet(row, index);
  if (!saved) return null;
  if (!preceding) return "Pierwszy zapis";
  const previous = preceding.sets.find(item => item.index === saved.index);
  if (!previous) return "Brak porównywalnej serii";
  const reps = saved.reps - previous.reps;
  const comparable = saved.weight !== null && previous.weight !== null;
  const load = comparable ? round(saved.weight - previous.weight) : null;
  const rir = saved.rir != null && previous.rir != null ? ` · RIR ${previous.rir} → ${saved.rir}`
    : saved.rir != null ? ` · RIR ${saved.rir}` : previous.rir != null ? ` · Poprzedni RIR ${previous.rir}` : "";
  const difference = [
    load ? `${signed(load)} kg` : null,
    reps ? `${signed(reps)} ${Math.abs(reps) === 1 ? "powtórzenie" : "powt."}` : null,
    load && reps ? `${signed(round(saved.weight * saved.reps - previous.weight * previous.reps))} kg objętości` : null,
  ].filter(Boolean);
  if (load === null) difference.push("brak porównania ciężaru");
  return (difference.length ? difference.join(" · ") : "Taki sam wynik") + rir;
}

function seriesMetrics(set, exercise) {
  const { weight, reps } = set;
  if (weight == null) return [];
  return [
    { kind: "reps", key: `reps:${weight}`, load: weight, value: reps },
    ...(String(exercise.id) !== "134" ? [{ kind: "weight", key: "weight", value: weight }] : []),
    ...(weight > 0 && String(exercise.id) !== "134" ? [
      { kind: "setVolume", key: "setVolume", value: round(weight * reps) },
    ] : []),
    ...(weight > 0 && reps <= 10 && supportsEstimate(exercise)
      ? [{ kind: "estimate", key: "estimate", value: round(reps === 1 ? weight : weight * (1 + reps / 30)) }] : []),
  ];
}

function evaluateMetrics(metrics, best, details, announce, events) {
  for (const metric of metrics) {
    const previous = best.get(metric.key);
    if (previous && metric.value <= previous.value) continue;
    const record = { ...metric, ...details, previous: previous?.value ?? null,
      change: previous ? round(metric.value - previous.value) : null };
    best.set(metric.key, record);
    if (announce && previous) events.push(record);
  }
}

export function recordsForExercise(exercise, sessions) {
  const best = new Map(), events = [];
  const chronological = [...sessions].sort((a,b) => a.date - b.date || String(a.sessionId).localeCompare(String(b.sessionId)));
  for (const [index, session] of chronological.entries()) {
    const location = { sessionId: session.sessionId, date: session.date };
    const earned = [];
    for (const set of [...session.sets].sort(sequence)) evaluateMetrics(seriesMetrics(set, exercise), best, { ...location, series: set.index }, index > 0, earned);
    if (session.hasLoad && !session.missingLoad && session.volume > 0 && String(exercise.id) !== "134") {
      evaluateMetrics([{ kind: "sessionVolume", key: "sessionVolume", value: round(session.volume) }], best, location, index > 0, earned);
    }
    const inSession = new Map();
    for (const record of earned) {
      const previous = inSession.get(record.key)?.previous ?? record.previous;
      const grouped = { ...record, previous, change:round(record.value - previous) };
      inSession.set(record.key,grouped);
      best.set(record.key,grouped);
    }
    events.push(...inSession.values());
  }
  return { best, events };
}

export function liveRecords(exercise, sessions) {
  const result = new Map();
  if (!sessions.length || exercise.skipped) return result;
  const { best } = recordsForExercise(exercise, sessions);
  exercise.sets.map((row,index) => ({row,index})).sort((a,b) =>
    sequence({...a.row,index:a.index},{...b.row,index:b.index})).forEach(({row,index}) => {
    const saved = performedSet(row,index);
    if (!saved) return;
    const hits = [];
    evaluateMetrics(seriesMetrics(saved,exercise),best,{},true,hits);
    if (hits.length) result.set(index,hits);
  });
  return result;
}

export function recordCatalog(workouts, exercises, histories = exerciseHistoryIndex(workouts)) {
  const library = new Map(exercises.map(exercise => [String(exercise.id),exercise]));
  for (const workout of workouts) for (const exercise of workout.exercises || []) {
    if (!library.has(String(exercise.id))) library.set(String(exercise.id),exercise);
  }
  return [...histories].flatMap(([id,sessions]) => {
    const exercise = library.get(id);
    if (!exercise) return [];
    const { best,events } = recordsForExercise(exercise,sessions);
    return [{ exercise, best:[...best.values()].filter(record => record.kind !== "weight" || record.value > 0).map(record => ({ ...record, exercise })),
      events:events.map(record => ({ ...record, exercise })) }];
  });
}
