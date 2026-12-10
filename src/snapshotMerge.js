const collectionKeys = new Set(["plans", "exercises", "workouts", "workoutTrash", "measurements", "mealEntries", "mealFavourites", "progressPhotos", "progressPhotoDeletes"]);
const objectKeys = new Set(["preferences", "waterByDate", "exerciseNotes", "nutritionGoals", "exerciseFavourites"]);
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
function equal(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((value, index) => equal(value, b[index]));
  if (!object(a) || !object(b)) return false;
  const keys = Object.keys(a).filter(key => a[key] !== undefined);
  return keys.length === Object.keys(b).filter(key => b[key] !== undefined).length && keys.every(key => equal(a[key], b[key]));
}
const keyed = items => Array.isArray(items) && items.every(item => object(item) && item.id != null)
  && new Set(items.map(item => String(item.id))).size === items.length;

export function mergeSnapshots(base, local, remote, resolution) {
  const conflicts = [];
  function choose(before, mine, theirs, path) {
    if (equal(mine, before)) return theirs;
    if (equal(theirs, before) || equal(theirs, mine)) return mine;
    if (path.length === 1 && ["manualCompletedDays", "legacyAttendanceDays"].includes(path[0]) &&
      [before, mine, theirs].every(items => Array.isArray(items) && items.every(item => typeof item === "string"))) {
      return [...new Set([...theirs, ...mine])].filter(item => choose(before.includes(item), mine.includes(item), theirs.includes(item), [...path, item]));
    }
    if (path.length === 1 && path[0] === "completedDays") return theirs;
    if (path.length === 0 || (path.length === 1 && objectKeys.has(path[0]) &&
      [before, mine, theirs].every(item => item == null || object(item)))) {
      return Object.fromEntries([...new Set(Object.keys(before || {}).concat(Object.keys(mine || {}), Object.keys(theirs || {})))]
        .flatMap(key => {
          const value = choose(before?.[key], mine?.[key], theirs?.[key], [...path, key]);
          return value === undefined ? [] : [[key, value]];
        }));
    }
    if (path.length === 1 && collectionKeys.has(path[0]) && [before, mine, theirs].every(keyed)) {
      const entries = list => new Map(list.map(row => [path[0] === "progressPhotos" ? `${row.date}/${row.angle}` : String(row.id), row]));
      const [old, left, right] = [before, mine, theirs].map(entries);
      const common = ids => [...ids.keys()].filter(id => old.has(id) && left.has(id) && right.has(id));
      const ordering = equal(common(old), common(left)) ? [right, left] : [left, right];
      return [...new Set(ordering.flatMap(map => [...map.keys()]))].map(id =>
        choose(old.get(id), left.get(id), right.get(id), [...path, id])).filter(item => item !== undefined);
    }
    conflicts.push(path.join(" / "));
    return resolution === "remote" ? theirs : mine;
  }
  const data = choose(base, local, remote, []);
  return { data, conflicts };
}

export function snapshotPatch(base, next) {
  const set = Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== undefined && !equal(base[key], value)));
  const remove = Object.keys(base).filter(key => !(key in next));
  return { set, remove };
}
