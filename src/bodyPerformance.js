import { allBodyMetrics, bodyNumber, datedMeasurements } from "./bodyMeasurements.js";
import { foodFields, shiftDay } from "./nutrition.js";
import { dateKey } from "./training.js";
import { performedSet, workoutTimestamp } from "./exerciseHistory.js";

export function bodyPeriod(data, from, to, recordItems) {
  const rows = datedMeasurements(data.measurements || [],to);
  const inRange = day => day >= from && day <= to;
  const measures = allBodyMetrics.flatMap(metric => {
    const readings = rows.flatMap(row => {
      const value = bodyNumber(row,metric.key);
      return value == null ? [] : [{ day:row.date, value }];
    });
    if (!readings.length) return [];
    const recent = readings.find(reading => inRange(reading.day));
    const prior = from !== "0000-00-00" ? readings.find(reading => reading.day < from) : null;
    const since = prior || readings.filter(reading => inRange(reading.day)).at(-1);
    const change = recent && since && since.day !== recent.day ? recent.value - since.value : null;
    return [{ ...metric, latest:readings[0], recent, since, change }];
  });
  const weights = new Map();
  for (const row of rows) {
    const weight = bodyNumber(row,"weight");
    if (weight != null && !weights.has(row.date)) weights.set(row.date,weight);
  }
  const days = [...weights.keys()].sort();
  let start = 0, sum = 0;
  const weightPoints = days.flatMap((day,index) => {
    const value = weights.get(day);
    sum += value;
    const cutoff = shiftDay(day,-6);
    while (days[start] < cutoff) { sum -= weights.get(days[start]); start++; }
    const count = index - start + 1;
    return inRange(day) ? [{ date:new Date(`${day}T12:00:00`).toLocaleDateString("pl-PL"),
      time:new Date(`${day}T12:00:00`).getTime(), value, average:count >= 2 ? sum/count : null, averageCount:count }] : [];
  });
  const meals = (data.mealEntries || []).filter(meal => inRange(meal.date));
  const mealDays = new Set(meals.map(meal => meal.date)).size;
  const nutrition = foodFields.map(([key,label,unit]) => {
    const daily = new Map();
    for (const meal of meals) {
      const values = daily.get(meal.date) || { total:0, incomplete:false, known:false };
      if (typeof meal[key] === "number" && Number.isFinite(meal[key]) && meal[key] >= 0) { values.total += meal[key]; values.known = true; }
      else values.incomplete = true;
      daily.set(meal.date,values);
    }
    const listed = [...daily.values()];
    const complete = listed.filter(value => !value.incomplete && value.known);
    const known = listed.filter(value => value.known);
    return { key,label,unit, mealDays, complete:complete.length, known:known.length,
      average: known.length ? known.reduce((sum,value) => sum + value.total,0) / known.length : null };
  });
  const workoutCount = (data.workouts || []).filter(workout => {
    const time = workoutTimestamp(workout);
    return time && inRange(dateKey(time)) && workout.exercises?.some(exercise => !exercise.skipped && exercise.sets?.some((row,index) => performedSet(row,index)));
  }).length;
  const records = recordItems.flatMap(item => item.events).filter(record => inRange(dateKey(record.date)));
  return { measures,weightPoints,nutrition,workoutCount,records };
}
