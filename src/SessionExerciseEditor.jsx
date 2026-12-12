import { useMemo, useState } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import { DialogSheet } from "./DialogSheet";
import { ExerciseFilters, matchesExercise } from "./ExerciseFilters.jsx";
import { ExerciseCatalogList } from "./ExerciseCatalogList.jsx";
import { ExerciseThumb } from "./ExerciseThumb.jsx";
import { hasSessionSets, sessionTargets } from "./sessionActions.js";
import { exerciseMetadata, replacementOptions } from "./exerciseMetadata.js";
import "./ExerciseSessionPanels.css";

export function SessionExerciseEditor({ mode, session, exercise, exercises, favourites, recent, workouts = [], onClose, onApply }) {
  const [selected, setSelected] = useState(mode === "parameters" ? exercise : null);
  const [filters,setFilters] = useState({ query: "", scope: "all" });
  const [values, setValues] = useState({ sets: exercise.targetSets ?? exercise.sets.length, reps: exercise.reps, rest: exercise.rest ?? 90 });
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const filtered = useMemo(() => exercises.filter(item => matchesExercise(item,filters,favourites,recent)),[exercises,filters,favourites,recent]);
  const inSession = useMemo(() => new Set(session.exercises.map(row => String(row.id))),[session.exercises]);
  const recommendations = useMemo(() => mode === "replace"
    ? replacementOptions(exercise,filtered.filter(item => !inSession.has(String(item.id))),workouts,favourites)
    : [],[mode,exercise,filtered,inSession,workouts,favourites]);
  const needsConfirmation = mode === "replace" && hasSessionSets(exercise);
  const choose = entry => {
    setSelected(entry); setValues({ sets: Number(entry.sets) || 3, reps: Number(entry.reps) || 10, rest: entry.rest ?? 90 }); setError(""); setConfirmed(false);
  };
  const submit = event => {
    event.preventDefault();
    if (!selected || (needsConfirmation && !confirmed)) return;
    try {
      const targets = sessionTargets(values);
      const result = onApply(selected, targets, confirmed);
      if (result) onClose();
      else setError("Nie udało się zapisać zmiany. Dane treningu pozostają zachowane. Spróbuj ponownie.");
    } catch (cause) { setError(cause.message); }
  };
  const title = mode === "add" ? "Dodaj ćwiczenie" : mode === "replace" ? "Zamień ćwiczenie" : "Edytuj parametry";
  return <DialogSheet labelledBy="session-editor-title" onClose={onClose} onSubmit={submit} className="workout-options-sheet session-exercise-editor">
    <header className="sheet-header"><h2 id="session-editor-title">{title}</h2><button type="button" className="icon-button" aria-label="Zamknij edycję sesji" onClick={onClose}><X size={20} /></button></header>
    <div className="sheet-body">
      <p className="session-only-hint">Tylko bieżący trening. Oryginalny plan pozostaje bez zmian.</p>
      {mode === "replace" && <div className="session-current-exercise"><small>Zastępowane ćwiczenie</small><b>{exercise.name}</b></div>}
      {!selected ? <>
        <ExerciseFilters exercises={exercises} filters={filters} onChange={(key,value) => setFilters(current => ({...current,[key]:value}))} searchLabel="Szukaj ćwiczenia do sesji" scopeLabel="Zakres katalogu sesji" secondary/>
        {mode === "replace" && <section className="replacement-options"><h3>Dopasowane zamienniki</h3>
          {recommendations.length ? recommendations.map(item => <button type="button" className="replacement-row" aria-label={`Proponowany zamiennik: ${item.exercise.name}`}
            key={item.exercise.id} onClick={() => choose(item.exercise)}><ExerciseThumb exercise={item.exercise} decorative eager/>
            <span><b>{item.exercise.name}</b><small>{item.exercise.equipment} · {item.reason}</small>{item.last && <small>Ostatnio · {item.last}</small>}</span></button>)
            : <p className="muted">{exerciseMetadata(exercise) ? "Brak dopasowań w wybranych filtrach." : "Uzupełnij mięśnie i wzorzec tego ćwiczenia, aby zobaczyć dopasowania."}</p>}</section>}
        <div className="session-exercise-picker"><ExerciseCatalogList exercises={filtered} onChoose={choose} action="Wybierz" isUnavailable={entry => inSession.has(String(entry.id))}/></div>
      </> : <>
        {mode !== "parameters" && <button type="button" className="workout-menu-action" onClick={() => { setSelected(null); setConfirmed(false); }}><ArrowLeft size={20} /> Wybierz inne ćwiczenie</button>}
        <div className="session-selected"><ExerciseThumb exercise={selected} decorative/><h3>{selected.name}</h3></div>
        <div className="session-target-fields">{[["sets", "Docelowe serie", 1, 50], ["reps", "Docelowe powtórzenia", 1, 1000], ["rest", "Przerwa (sekundy)", 0, 3600]].map(([key, label, min, max]) => <label key={key}>{label}<input name={key} inputMode="numeric" type="number" min={min} max={max} step="1" required value={values[key]} onChange={e => setValues(current => ({ ...current, [key]: e.target.value }))} /></label>)}</div>
        {mode === "parameters" && <p className="sheet-hint">Nowy cel nie nadpisuje wpisanych wyników. Mniejsza liczba docelowych serii nie usuwa istniejących. Dodatkowe serie korzystają z nowego celu powtórzeń.</p>}
        {needsConfirmation && <div className="session-replacement-warning"><p>{exercise.sets.some(row => row.completed)
          ? "Zatwierdzone serie zostaną w sesji. Zamiennik pojawi się po bieżącym ćwiczeniu." : "Niezatwierdzone wpisy bieżącego ćwiczenia zostaną usunięte."}</p>
          <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />Potwierdzam zamianę ćwiczenia</label></div>}
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
    {selected && <footer className="sheet-footer"><button type="submit" className="primary-cta" disabled={needsConfirmation && !confirmed}><Check size={20} />{mode === "add" ? "Dodaj do treningu" : mode === "replace" ? "Zamień w treningu" : "Zapisz parametry"}</button></footer>}
  </DialogSheet>;
}
