import { sessionTargets } from "./sessionActions.js";

const fold = label => String(label).toLocaleLowerCase("pl").normalize("NFD").replace(/\p{M}/gu,"").replace(/ł/g,"l")
  .replace(/[^a-z0-9]+/g," ").trim();
const aliases = { "hip thrust": "unoszenie bioder ze sztanga", "face pull": "przyciaganie liny do twarzy",
  "lat pulldown": "sciaganie drazka wyciagu", "bench press": "wyciskanie sztangi na lawce poziomej" };
function resolve(input, library) {
  const key = fold(input.name || "");
  const match = input.id != null ? library.filter(row => String(row.id) === String(input.id))
    : library.filter(row => fold(row.name) === (aliases[key] || key));
  if (match.length) return match;
  return key ? library.filter(row => fold(row.name).includes(key)) : [];
}
function target(source) {
  if (source.seconds != null || source.durationSeconds != null || /\d\s*(?:s|sek|min)\b/i.test(String(source.reps))) {
    throw new Error("Ćwiczenia czasowe nie są obsługiwane w imporcie.");
  }
  const reps = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(String(source.reps).trim());
  if (!reps) throw new Error("Podaj liczbę lub zakres powtórzeń.");
  const result = sessionTargets({ sets: source.sets, reps: reps[1], rest: source.rest ?? 90 });
  if (reps[2] && (Number(reps[2]) < result.reps || Number(reps[2]) > 1000)) throw new Error("Zakres powtórzeń jest nieprawidłowy.");
  return reps[2] ? { ...result, repsMax: Number(reps[2]) } : result;
}
function textPlan(text) {
  const [name, ...lines] = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return {
    name,
    exercises: lines.map((line, index) => {
      if (/\d\s*(?:s|sek|min)\b/i.test(line.replace(/[,;]\s*przerwa.*$/i,""))) throw new Error(`Wiersz ${index + 2}: ćwiczenie czasowe.`);
      const groups = /^(.*?)\s+[-–—]\s+(\d+)\s*[x×]\s*(\d+(?:\s*[-–—]\s*\d+)?)(?:\s*[,;]\s*przerwa\s+(\d+)\s*s)?$/iu.exec(line);
      if (!groups) throw new Error(`Wiersz ${index + 2}: użyj formatu „Ćwiczenie – 3 × 8–12”.`);
      const [, exercise, sets, reps, rest] = groups;
      return { name: exercise, sets, reps, rest };
    }),
  };
}
export function parsePlanImport(text, library) {
  const input = text.trim();
  if (!input || input.length > 20000) throw new Error("Wklej plan o długości do 20 000 znaków.");
  let source;
  if (input.startsWith("{") || input.startsWith("[")) {
    try { source = JSON.parse(input); } catch { throw new Error("Nieprawidłowy JSON."); }
    if (source?.version !== 1) throw new Error("Wymagany JSON w wersji 1.");
  } else source = textPlan(input);
  const name = typeof source.name === "string" ? source.name.trim() : "";
  if (!name || name.length > 140 || !Array.isArray(source.exercises) || !source.exercises.length || source.exercises.length > 72) {
    throw new Error("Plan wymaga nazwy i od 1 do 72 ćwiczeń.");
  }
  return { name, rows: source.exercises.map(entry => {
    if (!entry || typeof entry !== "object" || (!entry.name && entry.id == null)) throw new Error("Ćwiczenie wymaga nazwy lub ID.");
    const matches = resolve(entry, library);
    return { name: entry.name || `ID ${entry.id}`, id: matches.length === 1 ? matches[0].id : null,
      candidates: matches.map(row => row.id), targets: target(entry) };
  }) };
}
