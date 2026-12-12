import { exerciseHistoryIndex, historySetLabel, performedSet, workoutTimestamp } from "./exerciseHistory.js";
import { dateKey, weekDates } from "./training.js";
import { shiftDay } from "./nutrition.js";

export const muscles = {
  chest: "Klatka piersiowa", lats: "Najszersze grzbietu", upperBack: "Górna część pleców", lowerBack: "Dolna część pleców",
  frontDelt: "Barki przednie", sideDelt: "Barki boczne", rearDelt: "Barki tylne",
  biceps: "Biceps", triceps: "Triceps", forearms: "Przedramiona", abs: "Brzuch", obliques: "Mięśnie skośne brzucha",
  glutes: "Pośladki", quads: "Czworogłowe ud", hamstrings: "Tylna część ud", calves: "Łydki", adductors: "Przywodziciele ud",
};
export const movements = {
  press: "Wyciskanie poziome", incline: "Wyciskanie skośne", fly: "Przywodzenie ramion", dip: "Pompki na poręczach",
  row: "Przyciąganie poziome", pulldown: "Przyciąganie pionowe", pullover: "Ściąganie prostymi ramionami",
  hinge: "Zgięcie bioder", hipThrust: "Wyprost bioder w podporze", kick: "Wyprost nogi w biodrze",
  squat: "Przysiad lub wypychanie", lunge: "Krok lub przysiad jednonóż", legExtend: "Wyprost kolana", legCurl: "Zgięcie kolana",
  abduct: "Odwodzenie nóg", adduct: "Przywodzenie nóg", calf: "Wspięcie na palce",
  shoulderPress: "Wyciskanie nad głowę", lateral: "Unoszenie ramienia bokiem", reverseFly: "Odwrotna rozpiętka",
  facePull: "Przyciąganie do twarzy", shrug: "Unoszenie łopatek", curl: "Zgięcie łokcia", triceps: "Wyprost łokcia",
  overheadTriceps: "Wyprost łokcia nad głową", crunch: "Zgięcie tułowia", legRaise: "Unoszenie kolan", rotate: "Rotacja tułowia",
};
export const exerciseKinds = { compound: "Wielostawowe", isolation: "Izolowane" };
const profiles = [
  [[100,102,126,129,130],"press","compound",["chest"],["frontDelt","triceps"]],
  [[1,128],"incline","compound",["chest"],["frontDelt","triceps"]],
  [[101,103,127],"fly","isolation",["chest"],["frontDelt"]],
  [[104],"hinge","compound",["glutes","hamstrings"],["lowerBack","quads","upperBack","lats","forearms","abs"]],
  [[109],"hinge","compound",["hamstrings","glutes"],["lowerBack","forearms","upperBack","abs"]],
  [[136],"hinge","compound",["lowerBack","glutes"],["hamstrings","abs"]],
  [[105,135],"row","compound",["upperBack","lats"],["biceps","rearDelt","forearms","lowerBack"]],
  [[106,108,131],"row","compound",["lats","upperBack"],["biceps","rearDelt","forearms"]],
  [[2,107,132,134],"pulldown","compound",["lats"],["biceps","upperBack","forearms"]],
  [[133],"pullover","isolation",["lats"],["triceps","abs"]],
  [[3,138,140],"squat","compound",["quads","glutes"],["adductors","lowerBack","abs"]],
  [[139],"squat","compound",["quads"],["glutes","upperBack","abs"]],
  [[112,137],"squat","compound",["quads","glutes"],["adductors"]],
  [[110,111,147],"lunge","compound",["quads","glutes"],["hamstrings","adductors","abs"]],
  [[113],"legExtend","isolation",["quads"],[]],
  [[114,141],"legCurl","isolation",["hamstrings"],["calves"]],
  [[115,144],"hipThrust","compound",["glutes"],["hamstrings","abs"]],
  [[116,145,146],"calf","isolation",["calves"],[]],
  [[142],"abduct","isolation",["glutes"],[]],
  [[143],"adduct","isolation",["adductors"],[]],
  [[148],"kick","isolation",["glutes"],["hamstrings"]],
  [[4,119,149],"shoulderPress","compound",["frontDelt"],["sideDelt","triceps","upperBack"]],
  [[117,150,152],"lateral","isolation",["sideDelt"],["upperBack"]],
  [[118],"facePull","compound",["rearDelt","upperBack"],["biceps","forearms"]],
  [[151,154],"reverseFly","isolation",["rearDelt"],["upperBack"]],
  [[153],"shrug","isolation",["upperBack"],["forearms"]],
  [[5,120,155,156,157,158],"curl","isolation",["biceps"],["forearms"]],
  [[121],"curl","isolation",["biceps","forearms"],[]],
  [[6,160,162],"triceps","isolation",["triceps"],[]],
  [[122,159],"overheadTriceps","isolation",["triceps"],[]],
  [[123],"dip","compound",["triceps","chest"],["frontDelt"]],
  [[161],"press","compound",["triceps"],["chest","frontDelt"]],
  [[124,163,164],"crunch","isolation",["abs"],["obliques"]],
  [[125],"legRaise","compound",["abs"],["obliques","forearms"]],
  [[165],"rotate","isolation",["obliques"],["abs"]],
];
const builtIns = new Map(profiles.flatMap(([ids,movement,kind,primary,secondary]) =>
  ids.map(id => [String(id), { movement, kind, primary, secondary }])));

export const isBuiltInExercise = id => builtIns.has(String(id));
export function exerciseMetadata(exercise) {
  if (!exercise) return null;
  const builtIn = builtIns.get(String(exercise.id));
  if (builtIn) return builtIn;
  const value = exercise.trainingMetadata;
  if (!value || !Object.hasOwn(movements,value.movement) || !Object.hasOwn(exerciseKinds,value.kind)) return null;
  const unique = values => [...new Set((Array.isArray(values) ? values : []).filter(key => Object.hasOwn(muscles,key)))];
  const primary = unique(value.primary);
  return primary.length ? { ...value, primary, secondary: unique(value.secondary).filter(key => !primary.includes(key)) } : null;
}

export const rangeOptions = [["week","Bieżący tydzień"],["7","7 dni"],["30","30 dni"],["90","90 dni"],["all","Całość"]];
export function rangeStart(range, today) {
  if (range === "all") return "0000-00-00";
  if (range === "week") return weekDates(new Date(`${today}T12:00:00`))[0];
  return shiftDay(today, 1 - Number(range));
}

export function muscleActivity(workouts, exercises, from, to) {
  const library = new Map(exercises.map(item => [String(item.id),item]));
  const totals = new Map(Object.keys(muscles).map(key => [key, { direct: 0, assist: 0, last: null, sessions: new Set(), exercises: new Map() }]));
  const unknown = new Map();
  for (const workout of workouts) {
    const time = workoutTimestamp(workout);
    if (!time) continue;
    const day = dateKey(time);
    if (day < from || day > to) continue;
    for (const recorded of workout.exercises || []) {
      if (recorded.skipped) continue;
      const count = (recorded.sets || []).filter((row,index) => performedSet(row,index)).length;
      if (!count) continue;
      const id = String(recorded.id);
      const current = library.get(id);
      const data = exerciseMetadata(current || recorded);
      if (!data) { unknown.set(id, current || recorded); continue; }
      for (const [kind,list] of [["direct",data.primary],["assist",data.secondary]]) {
        for (const group of list) {
          const totalsForGroup = totals.get(group);
          totalsForGroup[kind] += count;
          totalsForGroup.last = Math.max(time, totalsForGroup.last || 0);
          totalsForGroup.sessions.add(workout.id);
          const item = totalsForGroup.exercises.get(id) || { id, name: current?.name || recorded.name, direct: 0, assist: 0 };
          item[kind] += count;
          totalsForGroup.exercises.set(id,item);
        }
      }
    }
  }
  return { totals, unknown: [...unknown.values()] };
}

const movementFamily = new Map([
  ["press","chestPress"],["incline","chestPress"],["dip","chestPress"],["triceps","elbow"],["overheadTriceps","elbow"],
  ["squat","knee"],["lunge","knee"],["hipThrust","hipExtension"],["kick","hipExtension"],
  ["reverseFly","rearDelt"],["facePull","rearDelt"],["crunch","abdominals"],["legRaise","abdominals"],
]);
export function replacementOptions(original, candidates, workouts, favourites = {}) {
  const base = exerciseMetadata(original);
  if (!base) return [];
  const historyById = exerciseHistoryIndex(workouts);
  return candidates.flatMap(exercise => {
    const item = exerciseMetadata(exercise);
    if (!item) return [];
    const sameMovement = base.movement === item.movement;
    const related = movementFamily.has(base.movement) && movementFamily.get(base.movement) === movementFamily.get(item.movement);
    const primary = item.primary.filter(key => base.primary.includes(key)).length;
    if (!primary || !(sameMovement || related)) return [];
    const secondary = item.secondary.filter(key => base.secondary.includes(key)).length;
    const history = historyById.get(String(exercise.id))?.[0];
    const similarEquipment = exercise.equipment === original.equipment ? 4 : 0;
    const sameImplementation = similarEquipment === 4 && exercise.equipment === "Suwnica Smitha" ? 0
      : exercise.equipment === "Suwnica Smitha" ? -5 : exercise.equipment === "Hantle" && original.equipment === "Sztanga" ? 6 : 0;
    const rank = (sameMovement ? 65 : 28) + 32 * primary / Math.max(item.primary.length,base.primary.length)
      + secondary * 2 + (base.kind === item.kind ? 4 : 0) + similarEquipment + sameImplementation
      + (exercise.equipment === "Maszyna" && original.equipment !== "Masa ciała" ? 3 : 0)
      + (favourites[exercise.id] ? 2 : 0) + (history ? 1 : 0);
    const reason = sameMovement ? "Ten sam wzorzec ruchu" : "Pokrewny ruch i wspólna partia główna";
    return [{ exercise, rank, reason, last: history ? historySetLabel(history.sets.at(-1)) : null }];
  }).sort((a,b) => b.rank - a.rank || a.exercise.name.localeCompare(b.exercise.name,"pl")).slice(0,5);
}
