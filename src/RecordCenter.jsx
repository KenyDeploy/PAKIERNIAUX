import {ExerciseThumb} from "./ExerciseThumb";
import { matchesExercise } from "./ExerciseFilters.jsx";
import { useState } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { muscles, exerciseMetadata } from "./exerciseMetadata.js";
import { recordDelta, recordLabels, recordValue, resultNumber } from "./performanceRecords.js";
import { dateKey } from "./training.js";
import { SectionNav } from "./SectionNav.jsx";
import { shiftDay } from "./nutrition.js";

export function RecordRows({ records, onWorkout, showExercise = false, onExercise }) {
  return <ul className="performance-records">{records.map(record => <li key={JSON.stringify([record.exercise?.id,record.key,record.sessionId,record.series])}>
    {onExercise&&<button className="record-photo" onClick={()=>onExercise(record.exercise.id)} aria-label={"Progres · "+record.exercise.name}><ExerciseThumb exercise={record.exercise} decorative/></button>}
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

export function RecordCenter({ items, today, onWorkout, onExercise }) {
  const [kind,setKind]=useState("weight");
  const [query,setQuery] = useState("");
  const [muscle,setMuscle] = useState("");
  const [period,setPeriod] = useState("all");
  const [page,setPage] = useState(1);
  const match = items.filter(({exercise}) => matchesExercise(exercise,{query})
    && (!muscle || exerciseMetadata(exercise)?.primary.includes(muscle)));
  const all = match.flatMap(item => period === "all" ? item.best : item.events)
    .filter(record => period !== "month" || dateKey(record.date).slice(0,7) === today.slice(0,7))
    .filter(record => period !== "recent" || dateKey(record.date) >= shiftDay(today,-6) && dateKey(record.date) <= today)
    .sort((a,b) => b.date - a.date);
  const entries=all.filter(row=>kind==="all"||row.kind===kind);
  const featured=entries[0];
  return <section className="performance-panel">
    <SectionNav label="Rodzaj rekordu" options={[["weight","Ciężar"],["sessionVolume","Objętość"],["estimate","1RM"],["all","Wszystkie"]]} value={kind} onChange={next=>{setKind(next);setPage(1)}}/>
    {featured&&<div className="native"><button className="panel best" onClick={()=>onExercise(featured.exercise.id)}>
      <Trophy/><small>{recordLabels[featured.kind]} · {new Date(featured.date).toLocaleDateString("pl-PL")}</small>
      <h3>{recordValue(featured)}</h3><b>{featured.exercise.name}</b>
    </button></div>}
    <details className="record-filter"><summary>Filtry · {period==="all"?"Najlepsze":period==="recent"?"7 dni":period==="month"?"Ten miesiąc":"Historia"}{query||muscle?" •":""}</summary>
    <SectionNav label="Widok rekordów" options={[["all","Najlepsze"],["recent","7 dni"],["month","Ten miesiąc"],["history","Historia"]]} value={period}
      onChange={value => { setPeriod(value); setPage(1); }}/>
    <div className="performance-filters"><label>Wyszukaj rekordy<input type="search" value={query} placeholder="Nazwa ćwiczenia" onChange={event => { setQuery(event.target.value); setPage(1); }}/></label>
      <label>Partia główna<select value={muscle} onChange={event => { setMuscle(event.target.value); setPage(1); }}><option value="">Wszystkie</option>
        {Object.entries(muscles).map(([id,name]) => <option value={id} key={id}>{name}</option>)}</select></label></div>
    </details>
    {entries.length ? <><RecordRows onExercise={onExercise} records={entries.slice(0,page*24)} onWorkout={onWorkout} showExercise/>
      {entries.length > page*24 && <button type="button" className="secondary-cta" onClick={() => setPage(current => current+1)}>Pokaż więcej</button>}</>
      : <p className="empty-state">Brak rekordów w tym widoku.</p>}
    <p className="muted">1RM to orientacyjny szacunek. Objętość w kg uwzględnia wyłącznie zapisane obciążenie.</p>
  </section>;
}
