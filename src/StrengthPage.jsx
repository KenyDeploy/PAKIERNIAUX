import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Dumbbell, History, TrendingUp } from "lucide-react";
import { SavedSeries } from "./ExerciseResults.jsx";
import { ExerciseFilters, matchesExercise, recentExerciseIds } from "./ExerciseFilters.jsx";
import { ExerciseThumb } from "./ExerciseThumb.jsx";
import { SectionNav } from "./SectionNav.jsx";
import { TrendChart } from "./Visuals.jsx";
import { exerciseHistoryIndex, historySetLabel, historyVolumeLabel } from "./exerciseHistory.js";
import { recordCatalog, supportsEstimate } from "./performanceRecords.js";
import { ExerciseRecords } from "./RecordCenter.jsx";
import { exerciseChartPoints, workoutVolumePoints } from "./chartData.js";
import { planName } from "./training.js";

const dateLabel = time => new Date(time).toLocaleDateString("pl-PL");
const format = value => value.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
const loadRows = rows => rows.filter(row => row.weight != null);
const bestLoad = rows => loadRows(rows).reduce((best,row) => !best || row.weight > best.weight || row.weight === best.weight && row.reps > best.reps ? row : best, null);
const rangeOptions = [[7,"7 dni"],[30,"30 dni"],[90,"90 dni"],[null,"Całość"]];
const rangePoints = (points, range) => range == null ? points : points.filter(point => point.time >= Date.now() - range * 86400000);
const metrics = [["weight","Ciężar"],["reps","Powt."],["volume","Objętość"]];

function ChartResult({ points, unit }) {
  if (!points.length) return <p className="empty-state">Brak zapisów dla tej metryki w wybranym okresie.</p>;
  if (points.length === 1) return <div className="strength-single"><small>Pierwszy zapis w tym zakresie · {points[0].date}</small><strong>{format(points[0].value)} {unit}</strong></div>;
  return <TrendChart points={points} unit={unit}/>;
}

export function StrengthDetail({ exercise, sessions, onWorkout, onPhoto, recordItem }) {
  const latest = sessions[0];
  const [range, setRange] = useState(null);
  const [metric, setMetric] = useState(() => sessions.some(row => row.sets.some(set => set.weight > 0)) ? "weight" : "reps");
  const [reps, setReps] = useState(null);
  const repetitionOptions = [...new Set(sessions.flatMap(row => loadRows(row.sets).map(set => set.reps)))].sort((a,b) => a-b);
  const comparableReps = repetitionOptions.includes(reps) ? reps : bestLoad(latest?.sets || [])?.reps ?? repetitionOptions.at(-1);
  const compare = exerciseChartPoints(sessions,"weight",comparableReps);
  const latestComparable = compare.at(-1);
  const previous = compare.at(-2);
  const delta = previous ? latestComparable.value - previous.value : null;
  const best = bestLoad(sessions.flatMap(row => row.sets).filter(set => set.reps === comparableReps));
  const allowEstimate = supportsEstimate(exercise) && sessions.some(row => row.sets.some(set => set.weight > 0 && set.reps <= 10));
  const records = useMemo(() => recordItem || recordCatalog([], [exercise],new Map([[String(exercise.id),sessions]]))[0],[recordItem,exercise,sessions]);
  const currentMetric = metric === "1rm" && !allowEstimate ? "weight" : metric;
  const points = rangePoints(currentMetric === "weight" ? compare : exerciseChartPoints(sessions,currentMetric),range);
  return <div className="strength-detail">
    <article className="s2-card strength-hero">
      <button type="button" className="strength-photo" aria-label="Powiększ zdjęcie ćwiczenia" onClick={() => onPhoto(exercise)}><ExerciseThumb exercise={exercise} decorative eager/></button>
      <div><small>{[exercise.category,exercise.equipment].filter(Boolean).join(" · ")}</small><h2>{exercise.name}</h2>
      {latest && <p>Ostatnia sesja · {dateLabel(latest.date)}</p>}</div>
    </article>
    {!latest ? <div className="s2-card s2-empty"><History size={22}/><h3>Brak wyników</h3><p>Wyniki pojawią się po zapisaniu treningu z tym ćwiczeniem.</p></div> : <>
      <div className="strength-metrics">
        <article className="s2-card"><small>Ostatnia seria</small><strong>{historySetLabel(latest.sets.at(-1))}</strong></article>
        <article className="s2-card"><small>{best ? `Rekord przy ${comparableReps} powt.` : "Rekord obciążenia"}</small><strong>{best ? historySetLabel(best) : "Brak zapisu"}</strong>
          {previous && <small className="strength-delta">{delta > 0 ? "+" : ""}{format(delta)} kg · względem {dateLabel(previous.time)}{latestComparable.time !== latest.date ? ` (wynik z ${dateLabel(latestComparable.time)})` : ""}</small>}</article>
      </div>
      <section className="strength-latest"><h3>Serie z ostatniego treningu</h3><SavedSeries session={latest}/></section>
      <ExerciseRecords item={records} onWorkout={onWorkout}/>
      <section className="s2-card chart-panel strength-chart"><h3>Progres ćwiczenia</h3>
        <SectionNav label="Metryka siły" options={allowEstimate ? [...metrics,["1rm","Szac. 1RM"]] : metrics} value={currentMetric} onChange={setMetric}/>
        <SectionNav label="Zakres wykresu" options={rangeOptions} value={range} onChange={setRange}/>
        {currentMetric === "weight" && repetitionOptions.length > 0 && <label>Porównuj serie o tej samej liczbie powtórzeń
          <select aria-label="Porównywalne powtórzenia" value={comparableReps} onChange={event => setReps(Number(event.target.value))}>{repetitionOptions.map(count => <option key={count} value={count}>{count} powt.</option>)}</select></label>}
        {currentMetric === "1rm" && <p className="muted">Szacunek Epleya z serii od 1 do 10 powtórzeń.</p>}
        <ChartResult points={points} unit={currentMetric === "reps" ? "powt." : "kg"}/>
      </section>
      <section className="strength-history"><h3>Historia serii</h3>
        {sessions.map((row,index) => <details className="s2-card strength-session" key={row.sessionId} open={index === 0 ? true : undefined}>
          <summary><span><b>{dateLabel(row.date)}</b><small>{planName(row.plan?.name) || "Trening"}</small></span><b>{row.sets.length} serii</b></summary>
          <div className="strength-sets">{row.sets.map((set,setIndex) => <div key={setIndex}><span>Seria {set.index}</span><b>{historySetLabel(set)}</b>{set.rir != null && <small>RIR {set.rir}</small>}{set.note && <p>{set.note}</p>}</div>)}</div>
          <p>{historyVolumeLabel(row)}</p>
          {row.notes?.map((note,i) => <p key={i}>{note}</p>)}
          <button type="button" className="secondary-cta" onClick={() => onWorkout(row.sessionId)}>Zobacz trening <ChevronRight size={17}/></button>
        </details>)}
      </section>
    </>}
  </div>;
}

function RecentTrend({ exercise, sessions, open }) {
  const [range,setRange] = useState(30);
  const best = bestLoad(sessions[0].sets);
  const metric = best ? "weight" : "reps";
  const points = rangePoints(exerciseChartPoints(sessions,metric,best?.reps),range);
  const unit = best ? "kg" : "powt.";
  const delta = points.length>1 ? points.at(-1).value - points.at(-2).value : null;
  return <article className="s2-card recent-trend">
    <button type="button" onClick={open}><ExerciseThumb exercise={exercise} decorative/><span>{exercise.name}</span><ChevronRight size={19}/></button>
    <div className="trend-metric">
      {points.length>0 && <strong>{format(points.at(-1).value)} {unit}</strong>}
      {delta!=null && <span data-positive={delta>0} title="Zmiana względem poprzedniego wyniku">{delta>0?"+":""}{format(delta)} {unit}</span>}
      <select aria-label="Okres wykresu na pulpicie" value={range ?? ""} onChange={e=>setRange(Number(e.target.value)||null)}>
        {rangeOptions.map(([id,label])=><option key={label} value={id ?? ""}>{label}</option>)}
      </select>
    </div>
    <small>{best ? "Największy ciężar przy "+best.reps+" powt." : "Najwięcej powtórzeń w serii"}</small>
    <ChartResult key={range} points={points} unit={unit}/>
    <div className="trend-history"><button onClick={open}><b>Ostatnie serie</b><span>Wszystkie ›</span></button>
      {sessions.slice(0,2).map(row=><button key={row.sessionId} onClick={open}>
        <small>{new Date(row.date).toLocaleDateString("pl-PL",{day:"numeric",month:"short"})}</small>
        <span>{row.sets.map((set,i)=><b key={i}>{historySetLabel(set)}</b>)}</span>
      </button>)}
    </div>
  </article>;
}

export function StrengthPage({ light, exercises, workouts, favourites, selected, onSelect, onWorkout, onPhoto, histories: sharedHistories, recordItems }) {
  const [filters,setFilters] = useState({ query: "", scope: "all" });
  const [showEmpty,setShowEmpty] = useState(false);
  const [showVolume,setShowVolume] = useState(false);
  const position = useRef(0);
  const shouldRestore = useRef(false);
  const recent = useMemo(() => recentExerciseIds(workouts),[workouts]);
  const { catalog, histories } = useMemo(() => {
    const byId = new Map(exercises.map(item => [String(item.id),item]));
    for (const workout of workouts) for (const row of workout.exercises || []) {
      if (!byId.has(String(row.id))) byId.set(String(row.id),row);
    }
    return {
      catalog: [...byId.values()],
      histories: sharedHistories || exerciseHistoryIndex(workouts),
    };
  },[exercises,workouts,sharedHistories]);
  const chosen = catalog.find(item => String(item.id) === selected);
  const found = catalog.filter(item => matchesExercise(item,filters,favourites,recent));
  const withResults = found.filter(item => histories.get(String(item.id))?.length)
    .sort((a,b) => histories.get(String(b.id))[0].date - histories.get(String(a.id))[0].date);
  const without = found.filter(item => !histories.get(String(item.id))?.length).sort((a,b) => a.name.localeCompare(b.name,"pl"));
  useLayoutEffect(() => {
    if (chosen) window.scrollTo({top:0,behavior:"instant"});
    else if (shouldRestore.current) {
      window.scrollTo({top:position.current,behavior:"instant"});
      shouldRestore.current = false;
    }
  },[chosen]);
  function select(id) {
    position.current = window.scrollY;
    shouldRestore.current = true;
    onSelect(String(id));
  }
  function row(item) {
    const last = histories.get(String(item.id))?.[0];
    const lastSet = last?.sets.at(-1);
    return <button type="button" className="s2-card strength-row" key={item.id} onClick={() => select(item.id)}>
      <ExerciseThumb exercise={item} decorative/><span><b>{item.name}</b>
      {last ? <><small>{dateLabel(last.date)} · ostatnia seria</small><strong>{historySetLabel(lastSet)}</strong></> : <small>{item.category} · Brak wyników</small>}</span><ChevronRight size={19}/>
    </button>;
  }
  return <div className="strength-page">
    {chosen && <div className="page-heading p2-heading"><h1>Siła</h1>{chosen && <button type="button" onClick={() => onSelect("")}><ArrowLeft size={17}/> Lista</button>}</div>}
    {chosen ? <StrengthDetail key={chosen.id} exercise={chosen} sessions={histories.get(String(chosen.id)) || []}
      recordItem={recordItems?.find(item => String(item.exercise.id) === String(chosen.id))} onWorkout={onWorkout} onPhoto={onPhoto}/> : <>
      <ExerciseFilters exercises={catalog} filters={filters} onChange={(key,value) => setFilters(current => ({...current,[key]:value}))} searchLabel="Szukaj wyników ćwiczenia" scopeLabel="Zakres wyników" compact secondary/>
      {!filters.query && withResults.length>0 && <RecentTrend key={withResults[0].id} exercise={withResults[0]} sessions={histories.get(String(withResults[0].id))} open={()=>select(withResults[0].id)}/>}
      <section className="strength-results"><h2>{light ? "Ostatnie wyniki" : <><Dumbbell size={19}/> Wyniki ćwiczeń</>}</h2>{withResults.length ? withResults.map(row) : <p className="empty-state">{found.length ? "W tym widoku nie ma jeszcze zapisanych wyników." : "Nie znaleziono pasujących ćwiczeń."}</p>}</section>
      {without.length > 0 && <details className="s2-card strength-catalog" open={showEmpty || Boolean(filters.query)} onToggle={event => { if (!filters.query) setShowEmpty(event.currentTarget.open); }}><summary>Ćwiczenia bez wyników ({without.length})</summary>{(showEmpty || filters.query) && <div>{without.map(row)}</div>}</details>}
      <details className="s2-card strength-catalog" onToggle={event => setShowVolume(event.currentTarget.open)}>
        <summary><TrendingUp size={18}/> Łączna objętość treningów</summary>{showVolume && <ChartResult points={workoutVolumePoints(workouts)} unit="kg"/>}
      </details>
    </>}
  </div>;
}
