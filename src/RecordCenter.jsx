import { matchesExercise } from "./ExerciseFilters.jsx";
import { useState } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { muscles, exerciseMetadata } from "./exerciseMetadata.js";
import { recordDelta, recordLabels, recordValue, resultNumber } from "./performanceRecords.js";
import { dateKey } from "./training.js";
import { SectionNav } from "./SectionNav.jsx";
import { shiftDay } from "./nutrition.js";

export function RecordRows({ records, onWorkout, showExercise = false }) {
  return <ul className="performance-records">{records.map(record => <li key={JSON.stringify([record.exercise?.id,record.key,record.sessionId,record.series])}>
    <div>{showExercise && <b>{record.exercise.name}</b>}<span>{recordLabels[record.kind]}
      {record.kind === "reps" && (record.load === 0 ? " · bez obciążenia" : ` · ${resultNumber(record.load)} kg`)}</span>
      <small>{new Date(record.date).toLocaleDateString("pl-PL")}{record.change != null
        ? ` · wcześniej ${recordValue({...record,value:record.previous})} (${recordDelta(record)})`
        : " · punkt odniesienia"}</small></div>
    <strong>{recordValue(record)}</strong>
    {onWorkout && <button type="button" className="icon-button" aria-label="Zobacz trening rekordu" onClick={() => onWorkout(record.sessionId)}><ChevronRight size={18}/></button>}
  </li>)}</ul>;
}

export function ExerciseRecords({ item, onWorkout, excerpt = false }) {
  if (!item?.best.length) return null;
  const best = excerpt ? item.best.filter(record => record.kind !== "reps").slice(0,3) : item.best;
  return <section className="performance-details"><h3><Trophy size={17}/> Rekordy osobiste</h3>
    <RecordRows records={best.length ? best : item.best.slice(0,3)} onWorkout={onWorkout}/>
    {!excerpt && item.events.length > 0 && <details><summary>Historia poprawiania rekordów ({item.events.length})</summary>
      <RecordRows records={[...item.events].reverse()} onWorkout={onWorkout}/></details>}
  </section>;
}

export function RecordCenter({ items, today, onWorkout }) {
  const [query,setQuery] = useState("");
  const [muscle,setMuscle] = useState("");
  const [period,setPeriod] = useState("all");
  const [page,setPage] = useState(1);
  const match = items.filter(({exercise}) => matchesExercise(exercise,{query})
    && (!muscle || exerciseMetadata(exercise)?.primary.includes(muscle)));
  const entries = match.flatMap(item => period === "all" ? item.best : item.events)
    .filter(record => period !== "month" || dateKey(record.date).slice(0,7) === today.slice(0,7))
    .filter(record => period !== "recent" || dateKey(record.date) >= shiftDay(today,-6) && dateKey(record.date) <= today)
    .sort((a,b) => b.date - a.date);
  return <section className="performance-panel"><h1>Rekordy osobiste</h1>
    <SectionNav label="Widok rekordów" options={[["all","Najlepsze"],["recent","7 dni"],["month","Ten miesiąc"],["history","Historia"]]} value={period}
      onChange={value => { setPeriod(value); setPage(1); }}/>
    <div className="performance-filters"><label>Wyszukaj rekordy<input type="search" value={query} placeholder="Nazwa ćwiczenia" onChange={event => { setQuery(event.target.value); setPage(1); }}/></label>
      <label>Partia główna<select value={muscle} onChange={event => { setMuscle(event.target.value); setPage(1); }}><option value="">Wszystkie</option>
        {Object.entries(muscles).map(([id,name]) => <option value={id} key={id}>{name}</option>)}</select></label></div>
    {entries.length ? <><RecordRows records={entries.slice(0,page*24)} onWorkout={onWorkout} showExercise/>
      {entries.length > page*24 && <button type="button" className="secondary-cta" onClick={() => setPage(current => current+1)}>Pokaż więcej</button>}</>
      : <p className="empty-state">Brak rekordów w tym widoku.</p>}
    <p className="muted">1RM to orientacyjny szacunek. Objętość w kg uwzględnia wyłącznie zapisane obciążenie.</p>
  </section>;
}
