import {historySetLabel} from "./exerciseHistory";
import { Heart } from "lucide-react";
import { ExerciseThumb } from "./ExerciseThumb.jsx";

export function ExerciseCatalogList({ histories, exercises, favourites, toggleFavourite, onChoose, action="Szczegóły", isUnavailable, compact=false, label }) {
  const groups = new Map();
  for (const exercise of exercises) {
    const title = exercise.category || "Pozostałe";
    if (!groups.has(title)) groups.set(title,[]);
    groups.get(title).push(exercise);
  }
  return <div className={"shared-exercise-catalog"+(compact?" is-compact":"")} aria-label={label}>
    {[...groups].map(([group,items]) => <section className="exercise-group" key={group}>
      <div className="exercise-group-heading"><h2>{group==="Klatka"?"Klatka piersiowa":group}</h2><span>{items.length}</span></div>
      {items.map(exercise => {
        const last=histories?.get(String(exercise.id))?.[0]?.sets.at(-1);
        const used = isUnavailable?.(exercise);
        const starred = Boolean(favourites?.[exercise.id]);
        return <div className="shared-catalog-entry" key={exercise.id}>
          <button type="button" className="exercise-row" aria-label={action+": "+exercise.name} disabled={used} onClick={() => onChoose(exercise)}>
            <ExerciseThumb exercise={exercise} decorative/>
            <span className="exercise-row-copy"><b className="exercise-open">{exercise.name}</b>{(used || exercise.equipment) && <small>{used?"Już w treningu":exercise.equipment}{last?" · "+historySetLabel(last):""}</small>}</span>
          </button>
          {toggleFavourite && <button type="button" className="icon-button catalog-favourite" aria-label={"Ulubione: "+exercise.name} aria-pressed={starred} onClick={() => toggleFavourite(exercise.id)}><Heart size={20} fill={starred?"currentColor":"none"}/></button>}
        </div>;
      })}
    </section>)}
    {!exercises.length && <p className="empty-state">Nie znaleziono pasujących ćwiczeń.</p>}
  </div>;
}
