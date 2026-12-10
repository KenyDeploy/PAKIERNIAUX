import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera, Check, ChevronDown, ChevronRight, Clock3, List, MoreHorizontal, Plus, Search, SlidersHorizontal, Star, StickyNote, Trash2 } from "lucide-react";
import { exerciseHistory } from "../src/exerciseHistory.js";
import { completeSession, dateKey, number, validSet } from "../src/training.js";
import { addSessionSet, skipSessionExercise } from "../src/sessionActions.js";
import { formatClock, extendSessionRest, pauseSessionRest, resumeSessionRest, restRemainingSeconds, skipSessionRest, startSessionRest, workoutElapsedSeconds, pauseWorkoutClock, resumeWorkoutClock } from "../src/trainingClock.js";
import { dateLabel, fmt, library } from "./demo.js";
import { IconButton, Meter, Photo, RowLink, Segments, Sheet } from "./ui.jsx";

const photos = [["compact", "Kompaktowe"], ["large", "Duże"], ["hidden", "Ukryte"]];
const libraryById = new Map(library.map(exercise => [exercise.id, exercise]));
const categories = [...new Set(library.map(exercise => exercise.category))];
const equipment = [...new Set(library.map(exercise => exercise.equipment))];
const exerciseLabel = exercise => `${exercise.category} · ${exercise.equipment}`;
const gainedSets = workout => workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);

function Catalog({ onSelect, favourites = [], onFavourite, exclude = [] }) {
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [gear, setGear] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const search = query.trim().toLocaleLowerCase("pl");
  const rows = library.filter(e => !exclude.includes(e.id) && (!category || e.category === category) && (!gear || e.equipment === gear)
    && (!onlySaved || favourites.includes(e.id)) && `${e.name} ${e.category} ${e.equipment}`.toLocaleLowerCase("pl").includes(search));
  return <>
    <div className="search-row"><label><Search size={18} /><input type="search" aria-label="Szukaj ćwiczenia" placeholder="Szukaj ćwiczenia" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <IconButton icon={SlidersHorizontal} label="Filtry katalogu" aria-expanded={filterOpen} onClick={() => setFilterOpen(!filterOpen)} /></div>
    {filterOpen && <div className="panel filter">
      <label className="field">Partia<select value={category} onChange={event => setCategory(event.target.value)}><option value="">Wszystkie partie</option>{categories.map(value => <option key={value}>{value}</option>)}</select></label>
      <label className="field">Sprzęt<select value={gear} onChange={event => setGear(event.target.value)}><option value="">Każdy sprzęt</option>{equipment.map(value => <option key={value}>{value}</option>)}</select></label>
      <button type="button" onClick={() => { setCategory(""); setGear(""); setQuery(""); }}>Wyczyść filtry</button>
    </div>}
    <header className="row results-head"><small>{rows.length} ćwiczeń</small>{onFavourite && <button type="button" className="text-button" aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)}><Star size={16} /> Ulubione</button>}</header>
    {rows.length ? <div className="panel list">{rows.map(exercise => <div className="row exercise-entry" key={exercise.id}>
      <button type="button" className="row exercise-select" onClick={() => onSelect(exercise)}><Photo exercise={exercise} decorative />
        <span><b>{exercise.name}</b><small>{exerciseLabel(exercise)}</small></span></button>
      {onFavourite ? <IconButton icon={Star} label={`Ulubione: ${exercise.name}`} aria-pressed={favourites.includes(exercise.id)} onClick={() => onFavourite(exercise.id)} />
        : <ChevronRight size={17} aria-hidden="true" />}
    </div>)}</div> : <p className="panel">Brak ćwiczeń pasujących do filtrów.</p>}
  </>;
}

function PlanForm({ original, onClose, onSave }) {
  const [draft, setDraft] = useState(original);
  const [picking, setPicking] = useState(false);
  const [confirm, setConfirm] = useState(false);
  function close() {
    if (JSON.stringify(draft) !== JSON.stringify(original)) setConfirm(true);
    else onClose();
  }
  function move(index, offset) {
    const reordered = [...draft.exercises];
    [reordered[index], reordered[index + offset]] = [reordered[index + offset], reordered[index]];
    setDraft({ ...draft, exercises: reordered });
  }
  return <Sheet title={picking ? "Wybierz ćwiczenie" : original.id ? "Edytuj plan" : "Nowy plan"} onClose={picking ? () => setPicking(false) : close}>
    {picking ? <Catalog exclude={draft.exercises} onSelect={exercise => { setDraft({ ...draft, exercises: [...draft.exercises, exercise.id] }); setPicking(false); }} />
      : <form onSubmit={event => { event.preventDefault(); if (draft.exercises.length && draft.name.trim()) onSave({ ...draft, name: draft.name.trim() }); }}>
        <label className="field">Nazwa planu<input required value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
        <label className="field">Harmonogram (opcjonalny)<input value={draft.days || ""} placeholder="np. poniedziałek i czwartek" onChange={event => setDraft({ ...draft, days: event.target.value })} /></label>
        <h3>Ćwiczenia w planie</h3>
        {draft.exercises.map((id, index) => {
          const exercise = libraryById.get(id);
          const target = draft.targets?.[id] || exercise;
          return <div className="panel plan-exercise" key={id}>
            <div className="row"><Photo exercise={exercise} decorative /><strong>{exercise.name}</strong></div>
            <div className="grid-three">
              {[["sets", "Serie", 1], ["reps", "Powt.", 1], ["rest", "Przerwa (s)", 0]].map(([key, title, min]) => <label className="field" key={key}>{title}
                <input type="number" min={min} required value={target[key]} onChange={event => setDraft({ ...draft, targets: { ...draft.targets, [id]: { ...target, [key]: event.target.value === "" ? "" : Number(event.target.value) } } })} />
              </label>)}
            </div>
            <div className="row order-actions"><span>Pozycja {index + 1}</span><IconButton icon={ArrowUp} disabled={index === 0} label="Przesuń w górę" onClick={() => move(index, -1)} />
              <IconButton icon={ArrowDown} disabled={index === draft.exercises.length - 1} label="Przesuń w dół" onClick={() => move(index, 1)} />
              <IconButton icon={Trash2} label="Usuń z planu" onClick={() => setDraft({ ...draft, exercises: draft.exercises.filter(item => item !== id) })} /></div>
          </div>;
        })}
        <button type="button" className="full" onClick={() => setPicking(true)}><Plus size={18} /> Dodaj ćwiczenie</button>
        {confirm && <div className="notice" role="alert">Porzucić zmiany? <button type="button" onClick={onClose}>Odrzuć zmiany</button><button type="button" onClick={() => setConfirm(false)}>Kontynuuj edycję</button></div>}
        <button className="primary full" disabled={!draft.exercises.length}>Zapisz plan</button>
      </form>}
  </Sheet>;
}

function ImportPlan({ onClose, onSave }) {
  const [name, setName] = useState("FBW D");
  const [text, setText] = useState("Wyciskanie hantli na skosie – 3 × 12\nŚciąganie drążka wyciągu – 3 × 10\nSuwnica – 3 × 12");
  const [rows, setRows] = useState(null);
  function preview() {
    setRows(text.split("\n").filter(line => line.trim()).map(line => {
      const [exerciseName, sets, reps] = line.split(/\s+[-–—]\s+|\s*[×x]\s*(?=\d)/u);
      const match = library.find(e => e.name.toLocaleLowerCase("pl") === exerciseName.trim().toLocaleLowerCase("pl"));
      return { line, id: match?.id || "", sets: Number(sets) || 3, reps: Number(reps) || 10, rest: 90 };
    }));
  }
  return <Sheet title={rows ? "Sprawdź dopasowanie" : "Import planu z GPT"} onClose={onClose}>
    <label className="field">Nazwa planu<input value={name} onChange={event => setName(event.target.value)} /></label>
    {rows ? <>
      {rows.map(({ line, id }, index) => <div className="panel" key={index}>
        {id && <Photo exercise={libraryById.get(id)} decorative />}
        <label className="field">{line}<select value={id} onChange={event => setRows(rows.map((row, i) => i === index ? { ...row, id: Number(event.target.value) || "" } : row))}>
          <option value="">Dopasuj ćwiczenie</option>{library.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      </div>)}
      <button type="button" className="primary full" disabled={!name.trim() || !rows.length || rows.some(row => !row.id) || new Set(rows.map(row => row.id)).size !== rows.length}
        onClick={() => onSave({ name: name.trim(), exercises: rows.map(row => row.id), targets: Object.fromEntries(rows.map(({ id, sets, reps, rest }) => [id, { sets, reps, rest }])), duration: "45 min" })}>Zapisz nowy plan</button>
    </> : <>
      <label className="field">Treść planu<textarea rows={5} value={text} onChange={event => setText(event.target.value)} /></label>
      <button type="button" className="primary full" onClick={preview}>Sprawdź dopasowanie</button>
    </>}
  </Sheet>;
}

export function Training({ tab, setTab, plans, setPlans, workouts, setWorkouts, manual, setManual, onStart, onReport }) {
  const [detail, setDetail] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [editor, setEditor] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [option, setOption] = useState(null);
  const [favourites, setFavourites] = useState([]);
  const [filter, setFilter] = useState("all");
  const [history, setHistory] = useState(null);
  const [historyMode, setHistoryMode] = useState("details");
  const [removed, setRemoved] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const entries = [...workouts.map(item => ({ ...item, date: dateKey(item.completedAt) })), ...manual.map(date => ({ id: date, date, manual: true }))]
    .filter(item => filter === "all" || (filter === "manual") === Boolean(item.manual)).sort((a, b) => b.date.localeCompare(a.date));
  const previous = detail ? exerciseHistory(workouts, detail.id)[0] : null;
  const savePlan = plan => {
    setPlans(current => plan.id ? current.map(item => item.id === plan.id ? plan : item) : [...current, { ...plan, id: crypto.randomUUID() }]);
    setEditor(null); setImportOpen(false);
  };
  return <>
    <div className="page-heading"><h1>Trening</h1></div>
    <Segments label="Widoki treningu" options={[["plans", "Moje plany"], ["catalog", "Ćwiczenia"], ["history", "Historia"]]} value={tab} onChange={setTab} />
    {tab === "plans" && <>
      <header className="row section-heading"><h2>Moje plany</h2><button type="button" className="primary" onClick={() => setEditor({ name: "", exercises: [], duration: "45 min" })}><Plus size={17} /> Nowy plan</button></header>
      <div className="row plan-tools"><small>Rotacja A → B → C</small><button type="button" onClick={() => setImportOpen(true)}>Import z GPT</button></div>
      {plans.filter(plan => showArchived ? plan.archived : !plan.archived).map((plan, index) => <article className="panel plan-card" key={plan.id}>
        <header className="row"><span className="letter">{plan.name.at(-1)}</span><div className="grow">
          <h3>{plan.name}</h3><small>{plan.exercises.length} ćwiczenia · ok. {plan.duration}</small></div>
          <IconButton icon={MoreHorizontal} label={`Opcje planu ${plan.name}`} onClick={() => setOption(plan)} /></header>
        <div className="plan-strip">{plan.exercises.slice(0, 3).map(id => <Photo key={id} exercise={libraryById.get(id)} decorative />)}</div>
        {!plan.archived && <div className="row"><button type="button" className={index === 0 ? "primary grow" : "grow"} onClick={() => onStart(plan)}>Rozpocznij <ArrowRight size={16} /></button><button type="button" onClick={() => setEditor(plan)}>Edytuj</button></div>}
      </article>)}
      {plans.some(plan => plan.archived) && <button type="button" className="full" onClick={() => setShowArchived(!showArchived)}>{showArchived ? "Pokaż aktywne" : "Pokaż archiwalne"}</button>}
    </>}
    {tab === "catalog" && <Catalog onSelect={setDetail} favourites={favourites} onFavourite={id => setFavourites(items => items.includes(id) ? items.filter(item => item !== id) : [...items, id])} />}
    {tab === "history" && <>
      <Segments label="Filtr historii" options={[["all", "Wszystkie"], ["results", "Z wynikami"], ["manual", "Ręczne"]]} value={filter} onChange={setFilter} />
      {removed && <div className="notice row">Wpis usunięty <button type="button" onClick={() => {
        if (removed.manual) setManual(items => [...items, removed.date]);
        else setWorkouts(items => [...items, removed].sort((a, b) => b.completedAt - a.completedAt));
        setRemoved(null);
      }}>Cofnij</button></div>}
      {entries.map(item => <article className="panel history-entry" key={item.id}>
        <header className="row"><div><p className="eyebrow">{dateLabel(item.date)}</p><h3>{item.manual ? "Trening oznaczony ręcznie" : item.plan.name}</h3></div>
          <IconButton icon={MoreHorizontal} label={`Opcje wpisu ${dateLabel(item.date)}`} onClick={() => { setHistory(item); setHistoryMode("menu"); }} /></header>
        {!item.manual && <><div className="grid-three metric-row"><div><small>Czas</small><b>{item.durationSeconds > 21600 ? "Sprawdź" : `${Math.floor(item.durationSeconds / 60)} min`}</b></div>
          <div><small>Serie</small><b>{gainedSets(item)}</b></div><div><small>Objętość</small><b>{fmt(item.volume)} kg</b></div></div>
          <RowLink onClick={() => { setHistory(item); setHistoryMode("details"); }}><b>Szczegóły serii</b></RowLink></>}
      </article>)}
      {!entries.length && <p className="panel">Brak wpisów w tym widoku.</p>}
    </>}
    {detail && !zoom && <Sheet title={detail.name} onClose={() => setDetail(null)}>
      <button type="button" className="photo-trigger detail-photo" onClick={() => setZoom(detail)} aria-label="Powiększ zdjęcie ćwiczenia"><Photo exercise={detail} lazy={false} /></button>
      <p>{exerciseLabel(detail)} · wizualizacja z katalogu</p>
      <section className="panel"><h3>Ostatni wynik</h3>
        {previous ? <><small>{new Date(previous.date).toLocaleDateString("pl-PL")}</small>{previous.sets.map((set, index) => <div className="row line-item" key={index}><span>Seria {index + 1}</span><b>{fmt(set.weight)} kg × {set.reps}</b></div>)}</>
          : <p>Brak wcześniejszych wyników.</p>}
      </section>
      <p>Domyślna przerwa <b>{detail.rest} s</b></p>
      <button type="button" className="primary full" onClick={() => { const plan = plans.find(item => !item.exercises.includes(detail.id)); setDetail(null); setEditor(plan ? { ...plan, exercises: [...plan.exercises, detail.id] } : { name: "", exercises: [detail.id], duration: "45 min" }); }}>Dodaj do planu</button>
    </Sheet>}
    {zoom && <Sheet title="Zdjęcie ćwiczenia" extraClass="photo-sheet" onClose={() => setZoom(null)}><Photo exercise={zoom} lazy={false} /><p>{zoom.name}</p></Sheet>}
    {editor && <PlanForm original={editor} onClose={() => setEditor(null)} onSave={savePlan} />}
    {importOpen && <ImportPlan onClose={() => setImportOpen(false)} onSave={savePlan} />}
    {option && <Sheet title={option.name} onClose={() => setOption(null)}>
      <button type="button" className="full" onClick={() => { savePlan({ ...option, id: null, archived: false, name: `${option.name} · kopia` }); setOption(null); }}>Duplikuj</button>
      <button type="button" className="full" onClick={() => { savePlan({ ...option, archived: !option.archived }); setOption(null); }}>{option.archived ? "Przywróć plan" : "Archiwizuj plan"}</button>
    </Sheet>}
    {history && <Sheet title={historyMode === "remove" ? "Usunąć wpis?" : historyMode === "edit" ? "Edytuj trening" : "Szczegóły treningu"} onClose={() => setHistory(null)}>
      {historyMode === "menu" && <>
        {!history.manual && <><button type="button" className="full" onClick={() => setHistoryMode("details")}>Szczegóły</button><button type="button" className="full" onClick={() => setHistoryMode("edit")}>Edytuj datę i czas</button>
          <button type="button" className="full" onClick={onReport}>Raport</button></>}
        <button type="button" className="full danger" onClick={() => setHistoryMode("remove")}>Usuń wpis</button></>}
      {historyMode === "details" && <><p>{dateLabel(history.date)} · {history.plan.name}</p>
        {history.exercises.map(exercise => <div className="panel" key={exercise.id}><h3>{exercise.name}</h3><p>{exercise.sets.map(set => `${fmt(set.weight)} kg × ${set.reps}`).join(" · ")}</p></div>)}</>}
      {historyMode === "edit" && <form onSubmit={event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const completedAt = new Date(`${values.get("date")}T18:00:00`).getTime();
        const durationSeconds = Number(values.get("minutes")) * 60;
        setWorkouts(items => items.map(item => item.id === history.id ? { ...item, completedAt, durationSeconds, startedAt: completedAt - durationSeconds * 1000 } : item));
        setHistory(null);
      }}><label className="field">Data<input name="date" type="date" defaultValue={history.date} required /></label>
        <label className="field">Czas (min)<input name="minutes" type="number" min="1" defaultValue={Math.round(history.durationSeconds / 60)} required /></label>
        <button className="primary full">Zapisz zmiany</button></form>}
      {historyMode === "remove" && <><p>Po usunięciu wpisu możesz go przywrócić przyciskiem „Cofnij”.</p><button type="button" className="full danger" onClick={() => {
        if (history.manual) setManual(items => items.filter(date => date !== history.date));
        else setWorkouts(items => items.filter(item => item.id !== history.id));
        setRemoved(history); setHistory(null);
      }}>Potwierdź usunięcie</button></>}
    </Sheet>}
  </>;
}

function SetField({ label, value, step, minimum, onChange }) {
  function adjust(direction) { onChange(String(Math.max(minimum, (number(value) || 0) + direction * step)).replace(".", ",")); }
  return <div className="set-field"><small>{label}</small><div className="row">
    <button type="button" aria-label={`Zmniejsz: ${label}`} onClick={() => adjust(-1)}>−</button>
    <input aria-label={label} inputMode={step === 1 ? "numeric" : "decimal"} value={value} onChange={event => onChange(event.target.value)} />
    <button type="button" aria-label={`Zwiększ: ${label}`} onClick={() => adjust(1)}>+</button>
  </div></div>;
}

export function ActiveWorkout({ session, setSession, workouts, photoSize, setPhotoSize, onMinimize, onFinish }) {
  const [now, setNow] = useState(Date.now);
  const [panel, setPanel] = useState(null);
  const [previousOpen, setPreviousOpen] = useState(false);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState({});
  const [editId, setEditId] = useState(null);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer); }, []);
  const exercise = session.exercises[session.index];
  const previous = exerciseHistory(workouts, exercise.id)[0];
  const confirmed = exercise.sets.filter(set => set.completed);
  const pending = exercise.sets.find(set => !set.completed);
  const row = editId ? exercise.sets.find(set => set.id === editId) : pending;
  const previousSet = previous?.sets[confirmed.length];
  const completed = session.exercises.filter(e => !e.skipped && e.sets.filter(set => set.completed).length >= e.targetSets).length;
  const target = session.exercises.reduce((sum, e) => sum + e.targetSets, 0);
  const finished = session.exercises.reduce((sum, e) => sum + (e.skipped ? 0 : Math.min(e.targetSets, e.sets.filter(set => set.completed).length)), 0);
  const rest = restRemainingSeconds(session, now);
  function updateExercise(changes) {
    setSession(current => ({ ...current, exercises: current.exercises.map((e, i) => i === current.index ? { ...e, ...changes } : e) }));
  }
  function updateRow(field, value) {
    updateExercise({ sets: exercise.sets.map(set => set.id === row.id ? { ...set, [field]: value } : set) });
  }
  function confirm() {
    const prepared = exercise.equipment === "Masa ciała" && !String(row.weight).trim() ? { ...row, weight: 0 } : row;
    if (!validSet(prepared)) { setError("Podaj poprawny ciężar i powtórzenia."); return; }
    setSession(current => {
      const sets = exercise.sets.map(set => set.id === row.id ? { ...prepared, weight: number(prepared.weight), reps: number(prepared.reps), completed: true } : set);
      const next = { ...current, exercises: current.exercises.map((e, i) => i === current.index ? { ...e, sets } : e) };
      return editId ? next : startSessionRest(next, Number(exercise.rest), exercise.name);
    });
    setError(""); setEditId(null); setNow(Date.now());
  }
  function newSet() {
    setSession(current => {
      const next = addSessionSet(current, current.index);
      if (!previousSet) return next;
      return { ...next, exercises: next.exercises.map((e, i) => i === next.index ? { ...e, sets: e.sets.map((set, pos) =>
        pos === e.sets.length - 1 ? { ...set, weight: String(previousSet.weight ?? ""), reps: String(previousSet.reps ?? "") } : set) } : e) };
    });
  }
  function changeExercise(index) {
    setSession(current => ({ ...current, index })); setPanel(null); setEditId(null); setError(""); setPreviousOpen(false); window.scrollTo(0, 0);
  }
  const last = session.index === session.exercises.length - 1;
  const result = panel === "finish" ? completeSession(session, now) : null;
  return <>
    <header className="topbar workout-bar"><IconButton icon={ChevronDown} label="Minimalizuj trening" onClick={onMinimize} />
      <div className="grow"><b>{session.plan.name}</b><small>Ćwiczenie {session.index + 1} z {session.exercises.length}</small></div>
      <button type="button" className="clock" onClick={() => setPanel("time")} aria-label="Czas i pauza"><Clock3 size={17} />{formatClock(workoutElapsedSeconds(session, now))}</button>
      <IconButton icon={MoreHorizontal} label="Opcje treningu" onClick={() => setPanel("menu")} /></header>
    <main id="content" className="active-main">
      <Meter label="Wykonane serie względem celu" value={finished} max={target} />
      <div className="row progress-label"><small>{completed} z {session.exercises.length} ukończonych celów</small>
        <button type="button" className="text-button" onClick={() => setPanel("list")}><List size={17} /> Lista ćwiczeń</button></div>
      {photoSize === "large" && <button type="button" className="photo-trigger featured-photo" aria-label="Powiększ zdjęcie ćwiczenia" onClick={() => setPanel("photo")}><Photo exercise={exercise} lazy={false} /></button>}
      <div className="row exercise-title">
        {photoSize === "compact" && <button type="button" className="photo-trigger compact-photo" aria-label="Powiększ zdjęcie ćwiczenia" onClick={() => setPanel("photo")}><Photo exercise={exercise} lazy={false} decorative /></button>}
        <div className="grow"><h1>{exercise.name}</h1><p>{exercise.category} · {exercise.targetSets} × {exercise.reps} · {exercise.rest} s</p></div>
        {photoSize === "hidden" && <IconButton icon={Camera} label="Powiększ zdjęcie ćwiczenia" onClick={() => setPanel("photo")} />}
        <IconButton icon={StickyNote} label="Notatki" onClick={() => setPanel("notes")} />
      </div>
      <section className="panel last-result">
        <button type="button" className="row row-link" aria-expanded={previousOpen} onClick={() => setPreviousOpen(!previousOpen)}><span><small className="eyebrow">Poprzedni trening</small>
          <b>{previous ? previous.sets.map(set => `${fmt(set.weight)}×${set.reps}`).join(" · ") : "Brak wyników"}</b></span><ChevronDown size={18} /></button>
        {previousOpen && previous && <div><p>{new Date(previous.date).toLocaleDateString("pl-PL")}</p>{previous.sets.map((set, index) =>
          <div className="row line-item" key={index}><span>Seria {index + 1}</span><b>{fmt(set.weight)} kg × {set.reps}</b></div>)}</div>}
      </section>
      {exercise.skipped ? <div className="notice row">Ćwiczenie pominięte <button type="button" onClick={() => setSession(current => skipSessionExercise(current, current.index, false))}>Cofnij</button></div> : <>
        <div className="row section-heading"><h2>Twoje serie</h2><small>{confirmed.length} / {exercise.targetSets} planowanych</small></div>
        {confirmed.filter(set => set.id !== editId).map((set, index) => <div className="row saved-set" key={set.id}><Check className="accent" size={18} /><span className="grow">Seria {index + 1}</span>
          <b>{fmt(set.weight)} kg × {set.reps}</b><button type="button" className="text-button" onClick={() => setEditId(set.id)}>Edytuj</button></div>)}
        {row && <section className="panel active-set">
          <div className="row"><h3>{editId ? "Edytuj serię" : `Seria ${confirmed.length + 1}`}</h3></div>
          {!editId && previousSet && <p className="quiet">Ostatnio {fmt(previousSet.weight)} kg × {previousSet.reps}</p>}
          <div className="grid-two"><SetField label={exercise.equipment === "Masa ciała" ? "Dodatkowe kg" : "Ciężar (kg)"} value={row.weight} step={2.5} minimum={0} onChange={value => updateRow("weight", value)} />
            <SetField label="Powtórzenia" value={row.reps} step={1} minimum={1} onChange={value => updateRow("reps", value)} /></div>
          {error && <p role="alert" className="danger">{error}</p>}
          <button type="button" className="primary full" onClick={confirm}><Check size={18} /> {editId ? "Zapisz zmianę" : `Zapisz serię ${confirmed.length + 1}`}</button>
          {editId && <button type="button" className="full danger" onClick={() => setPanel("remove-set")}>Usuń serię</button>}
        </section>}
        {!row && <button type="button" className="full add-set" onClick={newSet}><Plus size={18} /> Dodaj serię</button>}
      </>}
      {rest > 0 && <div className="panel row rest"><div className="grow"><small>Przerwa</small><b className="accent">{formatClock(rest)}</b></div>
        <button type="button" onClick={() => setSession(state => extendSessionRest(state))}>+15 s</button>
        <button type="button" onClick={() => setSession(state => state.restPausedRemainingMs != null ? resumeSessionRest(state) : pauseSessionRest(state))}>{session.restPausedRemainingMs != null ? "Wznów" : "Pauza"}</button>
        <button type="button" className="text-button" onClick={() => setSession(skipSessionRest)}>Pomiń</button></div>}
      <div className="row"><button type="button" className="text-button" onClick={() => setPanel("swap")}>Zamień ćwiczenie</button>
        <button type="button" className="text-button" onClick={() => setPanel("menu")}>Opcje</button></div>
    </main>
    <nav className="bottom workout-bottom" aria-label="Nawigacja ćwiczeń">
      <IconButton icon={ArrowLeft} label="Poprzednie ćwiczenie" disabled={!session.index} onClick={() => changeExercise(session.index - 1)} />
      <button type="button" className={confirmed.length >= exercise.targetSets || last ? "primary grow" : "grow"} onClick={() => last ? setPanel("finish") : changeExercise(session.index + 1)}>
        {last ? "Zakończ trening" : "Następne ćwiczenie"} <ArrowRight size={17} /></button>
    </nav>
    {panel === "photo" && <Sheet title="Zdjęcie ćwiczenia" extraClass="photo-sheet" onClose={() => setPanel(null)}><Photo exercise={exercise} lazy={false} /><p>{exercise.name}</p></Sheet>}
    {panel === "list" && <Sheet title="Ćwiczenia w sesji" onClose={() => setPanel(null)}>{session.exercises.map((e, index) => <RowLink key={e.id} onClick={() => changeExercise(index)}><span>{index + 1}. {e.name}</span></RowLink>)}</Sheet>}
    {panel === "menu" && <Sheet title="Opcje treningu" onClose={() => setPanel(null)}>
      <h3>Zdjęcie ćwiczenia</h3><Segments label="Wielkość zdjęcia" options={photos} value={photoSize} onChange={setPhotoSize} />
      <button type="button" className="full" onClick={() => setPanel("add")}>Dodaj inne ćwiczenie</button>
      <button type="button" className="full" onClick={() => setPanel("notes")}>Notatki</button>
      <button type="button" className="full" onClick={() => { setSession(current => skipSessionExercise(current, current.index, !exercise.skipped)); setPanel(null); }}>{exercise.skipped ? "Cofnij pominięcie" : "Pomiń ćwiczenie"}</button>
      <button type="button" className="full" onClick={() => setPanel("finish")}>Zakończ trening</button>
    </Sheet>}
    {["add", "swap"].includes(panel) && <Sheet title={panel === "add" ? "Dodaj ćwiczenie" : "Wybierz zamiennik"} onClose={() => setPanel(null)}>
      {panel === "swap" && confirmed.length > 0 && <p>Zapisane serie pozostaną w sesji. Zamiennik pojawi się po tym ćwiczeniu.</p>}
      <Catalog exclude={session.exercises.map(e => e.id)} onSelect={selected => {
        const added = { ...selected, targetSets: selected.sets, sets: [{ id: crypto.randomUUID(), weight: "", reps: String(selected.reps), completed: false }] };
        const index = panel === "add" ? session.exercises.length : session.index + (confirmed.length ? 1 : 0);
        const next = [...session.exercises];
        next.splice(index, panel === "swap" && !confirmed.length ? 1 : 0, added);
        setSession({ ...session, exercises: next, index }); setPanel(null); setEditId(null); setPreviousOpen(false);
      }} />
    </Sheet>}
    {panel === "notes" && <Sheet title="Notatki" onClose={() => setPanel(null)}>
      <label className="field">Stała do ćwiczenia<textarea value={notes[exercise.id] || ""} onChange={event => setNotes({ ...notes, [exercise.id]: event.target.value })} /></label>
      <label className="field">Do dzisiejszego ćwiczenia<textarea value={exercise.note || ""} onChange={event => updateExercise({ note: event.target.value })} /></label>
      <label className="field">Do sesji<textarea value={session.note || ""} onChange={event => setSession({ ...session, note: event.target.value })} /></label>
      <button className="primary full" type="button" onClick={() => setPanel(null)}>Gotowe</button>
    </Sheet>}
    {panel === "time" && <Sheet title="Czas treningu" onClose={() => setPanel(null)}><p className="big">{formatClock(workoutElapsedSeconds(session, now))}</p>
      <button type="button" className="primary full" onClick={() => { setSession(current => current.pausedAt != null ? resumeWorkoutClock(current) : pauseWorkoutClock(current)); setPanel(null); }}>{session.pausedAt != null ? "Wznów czas" : "Wstrzymaj czas"}</button></Sheet>}
    {panel === "remove-set" && <Sheet title="Usunąć serię?" onClose={() => setPanel(null)}><button type="button" className="full danger" onClick={() => {
      updateExercise({ sets: exercise.sets.filter(set => set.id !== editId) }); setEditId(null); setPanel(null);
    }}>Potwierdź usunięcie serii</button></Sheet>}
    {panel === "finish" && <Sheet title="Podsumowanie treningu" onClose={() => setPanel(null)}>
      {result ? <><div className="panel"><b>{gainedSets(result)} zapisanych serii · {fmt(result.volume)} kg</b><p>{formatClock(result.durationSeconds)}</p></div>
        <button type="button" className="primary full" onClick={() => onFinish(result)}>Zapisz trening i otwórz raport</button></>
        : <><p>Brak zapisanych serii.</p><button type="button" className="full danger" onClick={() => onFinish(null)}>Odrzuć pustą sesję</button></>}
    </Sheet>}
  </>;
}
