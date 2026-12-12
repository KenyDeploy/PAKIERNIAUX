import { Search, SlidersHorizontal } from "lucide-react";
import { SectionNav } from "./SectionNav.jsx";

const fold = value => value.toLocaleLowerCase("pl").normalize("NFD").replace(/\p{M}/gu,"").replaceAll("ł","l");
export function matchesExercise(exercise, { query = "", category, equipment, scope }, favourites = {}, recent = new Set()) {
  const terms = fold(query.trim()).split(/\s+/);
  const text = fold([exercise.name, exercise.category, exercise.equipment].join(" "));
  return (!category || category === "Wszystkie" || category === exercise.category)
    && (!equipment || equipment === "Wszystkie" || equipment === exercise.equipment)
    && (scope !== "favourites" || Boolean(favourites[exercise.id]))
    && (scope !== "recent" || recent.has(String(exercise.id)))
    && terms.every(term => text.includes(term));
}

export function recentExerciseIds(workouts) {
  return new Set([...workouts].sort((a,b) => new Date(b.completedAt) - new Date(a.completedAt)).slice(0,5)
    .flatMap(row => (row.exercises || []).filter(exercise => !exercise.skipped).map(exercise => String(exercise.id))));
}

const scopeOptions = [["all","Wszystkie"],["favourites","Ulubione"],["recent","Ostatnio używane"]];
export function ExerciseFilters({ exercises, filters, onChange, searchLabel, scopeLabel, compact = false, secondary = false, extraFilters }) {
  const categories = [...new Set(exercises.map(item => item.category).filter(Boolean))].sort((a,b) => a.localeCompare(b,"pl"));
  const equipment = [...new Set(exercises.map(item => item.equipment).filter(Boolean))].sort((a,b) => a.localeCompare(b,"pl"));
  const advanced = <div className="exercise-filter-pair">
      <label>Partia<select aria-label="Filtr partii" value={filters.category || ""} onChange={event => onChange("category",event.target.value)}><option value="">Wszystkie</option>{categories.map(value => <option key={value}>{value}</option>)}</select></label>
      {!compact && <label>Sprzęt<select aria-label="Filtr sprzętu" value={filters.equipment || ""} onChange={event => onChange("equipment",event.target.value)}><option value="">Każdy sprzęt</option>{equipment.map(value => <option key={value}>{value}</option>)}</select></label>}
    </div>;
  return <div className="exercise-filters">
    <div className="catalog-search-row">
      <label className="search-box"><Search size={19}/><input aria-label={searchLabel} placeholder="Szukaj ćwiczenia…" type="search" value={filters.query || ""} onChange={event => onChange("query",event.target.value)}/></label>
      {secondary && <details className="catalog-filter-popover"><summary aria-label="Filtry ćwiczeń"><SlidersHorizontal size={19}/>{filters.category || filters.equipment ? <i aria-hidden="true"/> : null}</summary><div>{advanced}{extraFilters}</div></details>}
    </div>
    {scopeLabel && <SectionNav label={scopeLabel} options={scopeOptions} value={filters.scope || "all"} onChange={value => onChange("scope",value)}/>}
    {!secondary && advanced}
  </div>;
}
