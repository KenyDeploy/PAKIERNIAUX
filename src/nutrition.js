import { dateKey, number } from "./training.js";

export const foodFields = [["kcal", "Kalorie", "kcal"], ["protein", "Białko", "g"], ["carbs", "Węglowodany", "g"], ["fat", "Tłuszcze", "g"]];
export const foodFormat = value => value == null ? "—" : value.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
export const optionalAmount = value => value == null || String(value).trim() === "" ? null : number(value);
export function foodTotals(rows) {
  return Object.fromEntries(foodFields.map(([key]) => {
    const known = rows.map(row => row[key]).filter(value => typeof value === "number" && Number.isFinite(value) && value >= 0);
    return [key, { value: known.length ? known.reduce((sum, value) => sum + value, 0) : null, known: known.length, missing: rows.length - known.length }];
  }));
}
export function shiftDay(day, offset) {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return dateKey(date);
}
export function mealValues(values, date, template = false) {
  const name = String(values.name || "").trim();
  const parts = Object.fromEntries(foodFields.map(([key]) => [key, optionalAmount(values[key])]));
  if (!name || Object.values(parts).every(value => value == null) ||
      Object.values(parts).some(value => value != null && (!Number.isFinite(value) || value < 0))) {
    throw new Error("Podaj nazwę oraz co najmniej jedną poprawną wartość od zera.");
  }
  const base = { name, ...parts, note: String(values.note || "").trim() };
  if (template) return base;
  const day = values.date || date;
  if (dateKey(new Date(`${day}T12:00:00`)) !== day || !/^([01]\d|2[0-3]):[0-5]\d$/.test(values.time || "")) {
    throw new Error("Podaj poprawną datę i godzinę.");
  }
  return { ...base, date: day, time: values.time };
}
export function portionValues(template, portion) {
  const factor = optionalAmount(portion);
  if (!(factor > 0) || !Number.isFinite(factor)) throw new Error("Podaj prawidłowy mnożnik porcji.");
  return Object.fromEntries(foodFields.map(([key]) => {
    const amount = template[key] == null ? null : template[key] * factor;
    if (amount !== null && !Number.isFinite(amount)) throw new Error("Porcja jest zbyt duża.");
    return [key, amount == null ? null : Math.round(amount * 100) / 100];
  }));
}
