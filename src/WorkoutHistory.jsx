import { useEffect, useState } from "react";
import { ChevronRight, Ellipsis, Trophy, X } from "lucide-react";
import { DialogSheet } from "./DialogSheet.jsx";
import { DraftDialogSheet } from "./DraftDialogSheet.jsx";
import { seriesResultLabel } from "./workoutSession.js";
import { durationForStats, durationLabel, formatWorkoutDuration, editWorkout, historyRows, withHistory } from "./workoutHistory.js";
import { dateKey } from "./training.js";
import { RecordRows } from "./RecordCenter.jsx";

const dateLabel = day => new Date(`${day}T12:00:00`).toLocaleDateString("pl-PL");
const format = value => Number(value || 0).toLocaleString("pl-PL", { maximumFractionDigits: 2 });
const Header = ({ title, close }) => <header className="sheet-header"><h2 id="history-sheet-title">{title}</h2>
  <button type="button" className="icon-button" aria-label="Zamknij" onClick={close}><X size={20} /></button></header>;

function EditHistory({ entry, onSave, onClose }) {
  const workout = entry.workout;
  const [values, setValues] = useState(() => ({
    date: entry.date, seconds: durationForStats(workout) ?? "", preserveTime: durationForStats(workout) == null && workout.durationSeconds != null,
    note: workout.note ?? "", exercises: workout.exercises.map(exercise =>
      exercise.sets.map(row => ({ weight: row.weight ?? "", reps: row.reps, rir: row.rir ?? "" }))),
  }));
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  function change(patch) { setValues(current => ({ ...current, ...patch })); setDirty(true); }
  function submit(event) {
    event.preventDefault();
    try { if (!onSave(editWorkout(workout, values))) setError("Nie udało się zapisać. Spróbuj ponownie."); }
    catch (cause) { setError(cause.message); }
  }
  return <DraftDialogSheet title="Edytuj trening" labelledBy="history-sheet-title" onClose={onClose} onSubmit={submit} dirty={dirty}>{close => <>
    <Header title="Edytuj trening" close={close} />
    <div className="sheet-body">
      <label>Data<input type="date" required value={values.date} onChange={event => change({ date: event.target.value })} /></label>
      {durationForStats(workout) == null && workout.durationSeconds != null && <label className="checkbox-line">
        <input type="checkbox" checked={values.preserveTime} onChange={event => change({ preserveTime: event.target.checked })} />
        Pozostaw czas do weryfikacji ({formatWorkoutDuration(workout.durationSeconds)})</label>}
      {!values.preserveTime && <label>Czas (sekundy)<input type="number" min="0" max="21600" value={values.seconds} onChange={event => change({ seconds: event.target.value })} /></label>}
      <label>Notatka treningu<textarea value={values.note} onChange={event => change({ note: event.target.value })} /></label>
      {workout.exercises.map((exercise, exerciseIndex) => <fieldset className="history-edit-exercise" key={exercise.id}>
        <legend>{exercise.name}</legend>
        {values.exercises[exerciseIndex].map((row, index) => <div className="history-fields" key={exercise.sets[index].id ?? index}>
          {!row.removed && [["weight", "Ciężar (kg)", 0], ["reps", "Powtórzenia", 1], ["rir", "RIR", 0]].map(([key, label, min]) => <label key={key}>{label}
            <input type="number" step={key === "weight" ? "any" : "1"} min={min} max={key === "rir" ? 10 : undefined}
              required={key === "reps"} value={row[key]} aria-label={`${exercise.name}, seria ${index + 1}, ${label}`}
              onChange={event => change({ exercises: values.exercises.map((sets, ei) => ei !== exerciseIndex ? sets :
                sets.map((set, si) => si !== index ? set : { ...set, [key]: event.target.value })) })} /></label>)}
          <button type="button" className="history-series-remove" aria-pressed={Boolean(row.removed)} onClick={() =>
            change({ exercises:values.exercises.map((sets, ei) => ei !== exerciseIndex ? sets :
              sets.map((set,si) => si !== index ? set : {...set,removed:!set.removed})) })}>
            {row.removed ? `Przywróć serię ${index+1}` : `Usuń serię ${index+1}`}</button>
        </div>)}
      </fieldset>)}
      {error && <p role="alert" className="form-error">{error}</p>}
    </div>
    <footer className="sheet-footer"><button className="primary-cta" type="submit">Zapisz zmiany</button></footer>
  </>}</DraftDialogSheet>;
}

export function WorkoutHistory({ data, onPersist, summary, onCloseSummary, onReport, today, summaryTotals, selectedWorkout, onSelectionHandled, recordItems = [] }) {
  const [filter, setFilter] = useState("all");
  const [entry, setEntry] = useState(null);
  const [mode, setMode] = useState("details");
  const [error, setError] = useState("");
  const manual = data.manualCompletedDays || data.completedDays;
  const rows = historyRows(data.workouts, manual, filter);
  useEffect(() => {
    if (!selectedWorkout) return;
    const row = historyRows(data.workouts,manual,"results").find(item => item.id === selectedWorkout);
    if (row) {setEntry(row);setMode("details");setError("");}
    onSelectionHandled();
  },[selectedWorkout]);
  const countsByDay = new Map();
  for (const workout of data.workouts) {
    const day = dateKey(workout.completedAt);
    countsByDay.set(day,(countsByDay.get(day) || 0)+1);
  }
  const timeFor = workout => new Date(workout.completedAt).toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"});
  const durations = data.workouts.map(durationForStats).filter(value => value != null);
  const monthVolume = data.workouts.filter(workout => dateKey(workout.completedAt).slice(0, 7) === today.slice(0, 7))
    .reduce((sum, workout) => sum + Number(workout.volume || 0), 0);
  const trash = data.workoutTrash || [];
  const summaryRecords = summary ? recordItems.flatMap(item => item.events.filter(record => record.sessionId === summary.id)) : [];
  function open(row, next) { setError(""); setEntry(row); setMode(next); }
  function close() { setEntry(null); setError(""); }
  function save(updated) {
    const saved = onPersist(current => {
      if (current.workouts.find(row => row.id === updated.id) !== entry.workout) throw new Error("Trening zmienił się. Otwórz go ponownie.");
      return withHistory(current, current.workouts.map(row => row.id === updated.id ? updated : row));
    });
    if (saved) close();
    return saved;
  }
  function remove() {
    const saved = onPersist(current => {
      const currentTrash = current.workoutTrash || [];
      if (!entry.workout) {
        return { ...withHistory(current, current.workouts, current.manualCompletedDays.filter(day => day !== entry.date)),
          workoutTrash: [...currentTrash, { date: entry.date, id: entry.id }] };
      }
      const workout = current.workouts.find(row => row.id === entry.id);
      if (workout !== entry.workout) throw new Error("Trening zmienił się. Otwórz go ponownie.");
      const next = withHistory(current, current.workouts.filter(row => row.id !== entry.id));
      return { ...next, workoutTrash: [...currentTrash, { id: entry.id, workout }] };
    });
    if (saved) close(); else setError("Nie udało się usunąć wpisu. Spróbuj ponownie.");
  }
  function restore(item) {
    if (!onPersist(current => {
      const next = item.workout ? withHistory(current, current.workouts.some(row => row.id === item.id)
        ? current.workouts : [...current.workouts, item.workout]) : withHistory(current, current.workouts, [...current.manualCompletedDays, item.date]);
      return { ...next, workoutTrash: current.workoutTrash.filter(row => row.id !== item.id) };
    })) setError("Nie udało się przywrócić wpisu.");
  }
  return <>
    <details className="history-stats"><summary>Statystyki treningów</summary>
    <div className="history-summary">
      <div><small>Treningi</small><b data-testid="history-training-count">{historyRows(data.workouts, manual, "all").length}</b></div>
      <div><small>Objętość w miesiącu</small><b>{format(monthVolume)} kg</b></div>
      <div><small>Średni czas</small><b>{durations.length ? formatWorkoutDuration(durations.reduce((sum,value) => sum + value,0) / durations.length) : "—"}</b></div>
    </div>
    </details>
    {summary && <section className="card workout-summary"><h2>Trening zapisany</h2><p>{format(summaryTotals.volume)} kg · {summaryTotals.sets} serii · {summaryTotals.reps} powtórzeń · {durationLabel(summary)}</p>
      {summaryRecords.length > 0 && <section className="workout-records performance-details"><h3><Trophy size={18}/> Nowe rekordy ({summaryRecords.length})</h3>
        <RecordRows records={summaryRecords} showExercise/></section>}
      {onReport && <button className="primary-cta" type="button" onClick={() => onReport(summary.id)}>Otwórz raport treningowy</button>}
      <button type="button" className="back-link" onClick={onCloseSummary}>Zamknij podsumowanie</button></section>}
    <div className="p2-segments" role="group" aria-label="Filtr historii">{[["all", "Wszystkie"], ["results", "Z wynikami"], ["manual", "Ręczne"]].map(([value, name]) =>
      <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{name}</button>)}</div>
    {error && !entry && <p className="form-error" role="alert">{error}</p>}
    {!rows.length && <div className="empty-state">Brak wpisów w tym widoku.</div>}
    <div className="history-list">{rows.map(row => <article className="history-row" key={row.id}>
      <time className="history-entry-date" dateTime={row.date}>{dateLabel(row.date)}{row.workout && countsByDay.get(row.date)>1 && <span className="history-time"> · {timeFor(row.workout)}</span>}</time>
      <div className="history-entry-content"><h2>{row.title}</h2>
        {row.workout ? <p>{durationLabel(row.workout)} · {row.workout.exercises.reduce((total, exercise) => total + exercise.sets.filter(set => set.completed && !set.skipped).length,0)} serii</p> : <p>Wpis z kalendarza · bez danych o seriach, czasie i objętości</p>}
      </div>
      {row.workout && <strong className="history-entry-volume">{format(row.workout.volume)} kg</strong>}
      <button type="button" className="icon-button history-options" aria-label={`Opcje wpisu ${dateLabel(row.date)}`} onClick={() => open(row, "details")}><Ellipsis size={20} /></button>
      {row.workout && <details className="session-details"><summary>{row.workout.exercises.length} ćw. · Pokaż serie</summary>{row.workout.exercises.map(exercise =>
        <div key={exercise.id}><b>{exercise.name}</b><p>{exercise.sets.map(set => seriesResultLabel(exercise, set)).join(" · ")}</p></div>)}</details>}
    </article>)}</div>
    {!!data.legacyAttendanceDays?.length && <details className="card"><summary>Starsze dni treningowe</summary>
      <p>W poprzedniej wersji zapisy ręczne i automatyczne współdzieliły datę. Jeśli wpis był niezależny, możesz oznaczyć go jako ręczny.</p>
      {data.legacyAttendanceDays.filter(day => !data.workouts.some(workout => dateKey(workout.completedAt) === day)).map(day =>
        <button type="button" className="secondary-cta" key={day} onClick={() => onPersist(current => ({ ...withHistory(current, current.workouts, [...current.manualCompletedDays, day]), legacyAttendanceDays: current.legacyAttendanceDays.filter(date => date !== day) }))}>{dateLabel(day)} · zachowaj jako ręczny</button>)}</details>}
    {!!trash.length && <details className="card"><summary>Kosz ({trash.length})</summary>{trash.map(item => <button key={item.id} type="button" className="secondary-cta" onClick={() => restore(item)}>
      Przywróć {item.workout?.plan?.name || dateLabel(item.date)} <ChevronRight size={16} /></button>)}</details>}
    {entry && mode === "edit" && <EditHistory entry={entry} onSave={save} onClose={close} />}
    {entry && mode !== "edit" && <DialogSheet labelledBy="history-sheet-title" onClose={close}>
      <Header title={mode === "remove" ? "Usunąć wpis?" : entry.title} close={close} />
      <div className="sheet-body">{mode === "remove" ? <p>Przywrócisz go z kosza w historii.</p> : <>
        <p>{dateLabel(entry.date)}{entry.workout && countsByDay.get(entry.date)>1 && " · "+timeFor(entry.workout)}{entry.workout && ` · ${durationLabel(entry.workout)}`}</p>
        {entry.workout?.note && <p>{entry.workout.note}</p>}
        {entry.workout?.exercises.map(exercise => <div key={exercise.id} className="history-result"><strong>{exercise.name}</strong>
          <p>{exercise.sets.map(set => seriesResultLabel(exercise, set)).join(" · ")}</p></div>)}
        {entry.workout && <button type="button" className="secondary-cta" onClick={() => setMode("edit")}>Edytuj trening</button>}
        {entry.workout && onReport && <button type="button" className="secondary-cta" onClick={() => onReport(entry.id)}>Otwórz raport</button>}
      </>}{error && <p className="form-error" role="alert">{error}</p>}</div>
      <footer className="sheet-footer"><button type="button" className="session-remove-action" onClick={() => {
        if (mode !== "remove") setMode("remove");
        else try { remove(); } catch (cause) { setError(cause.message); }
      }}>{mode === "remove" ? "Potwierdź usunięcie" : "Usuń wpis"}</button></footer>
    </DialogSheet>}
  </>;
}
