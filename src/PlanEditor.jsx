import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, Plus, Search, X } from "lucide-react";
import { DraftDialogSheet } from "./DraftDialogSheet";
import { formChanged, planFormValues, savePlanDraft } from "./formDrafts.js";
import { ExerciseThumb } from "./ExerciseThumb.jsx";
import "./PlanEditor.css";

export function PlanEditor({ plan, isNew, exercises, onPersist, onSaved, onClose }) {
  const [initial] = useState(plan);
  const [expected] = useState(isNew ? null : plan);
  const [draft, setDraft] = useState(plan);
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [equipment, setEquipment] = useState("");
  const committed = useRef(false);
  const dragging = useRef(null);
  const search = query.trim().toLocaleLowerCase("pl");
  const available = exercises.filter(item => !draft.exercises.includes(item.id) && (!category || item.category === category)
    && (!equipment || item.equipment === equipment) && [item.name, item.category, item.equipment].join(" ").toLocaleLowerCase("pl").includes(search));
  function change(field, value) { setDraft(current => ({ ...current, [field]: value })); }
  function move(from, to) {
    if (from === to || from == null || from < 0 || to < 0 || from >= draft.exercises.length || to >= draft.exercises.length) return;
    const next = [...draft.exercises]; next.splice(to, 0, next.splice(from,1)[0]);
    change("exercises", next);
  }
  function submit(event) {
    event.preventDefault();
    if (committed.current) return;
    try {
      const candidate = { ...draft, name: draft.name || initial.name };
      for (const id of candidate.exercises) {
        const target = candidate.targets?.[id];
        if (target?.repsMax && target.repsMax < target.reps) throw new Error("Górna granica powtórzeń musi być co najmniej równa dolnej.");
      }
      if (!onPersist(data => savePlanDraft(data, candidate, expected))) {
        setError("Nie zapisano planu. Spróbuj ponownie."); return;
      }
      committed.current = true;
      onSaved(candidate); onClose();
    } catch (cause) { setError(cause.message); }
  }
  return <DraftDialogSheet dirty={formChanged(planFormValues(initial,exercises),planFormValues(draft,exercises)) || JSON.stringify(initial.targets) !== JSON.stringify(draft.targets)}
    labelledBy="plan-editor-title" onClose={onClose} onSubmit={submit} className="plan-editor draft-plan-sheet">{requestClose => <>
    <header className="sheet-header"><h2 id="plan-editor-title">{isNew ? "Nowy plan" : "Edytuj plan"}</h2><button type="button" className="icon-button" aria-label="Zamknij" onClick={requestClose}><X size={18}/></button></header>
    <div className="sheet-body">
      <label>Nazwa planu<input name="name" value={draft.name ?? ""} onChange={event => change("name",event.target.value)}/></label>
      <label>Dni treningowe<input name="days" value={draft.days ?? ""} onChange={event => change("days",event.target.value)}/></label>
      <div className="p2-grid"><label>Rotacja<select value={draft.rotation || ""} onChange={event => change("rotation",event.target.value)}>
        <option value="">Bez rotacji</option><option>A</option><option>B</option><option>C</option></select></label>
        <label>Czas orientacyjny<input value={draft.duration || ""} placeholder="np. 45 min" onChange={event => change("duration",event.target.value)}/></label></div>
      <div className="editor-label"><b>Ćwiczenia w planie</b><small>{draft.exercises.length} wybranych</small></div>
      <div className="selected-exercises">{draft.exercises.map((id,index) => {
        const exercise = exercises.find(item => item.id === id);
        return <div className="plan-exercise-edit" key={id} onDragOver={event => event.preventDefault()} onDrop={event => {
          event.preventDefault(); move(dragging.current,index); dragging.current=null;
        }}>
          <div className="p2-plan-exercise"><span draggable onDragStart={event => { dragging.current=index; event.dataTransfer.setData("text/plain", String(index)); }}><ExerciseThumb exercise={exercise} decorative /></span><b>{exercise?.name}</b>
            <button type="button" className="icon-button" disabled={!index} aria-label={"Przesuń w górę: " + exercise?.name} onClick={() => move(index,index-1)}><ArrowUp size={16}/></button>
            <button type="button" className="icon-button" disabled={index === draft.exercises.length-1} aria-label={"Przesuń w dół: " + exercise?.name} onClick={() => move(index,index+1)}><ArrowDown size={16}/></button>
          </div>
          <button type="button" aria-label={"Usuń z planu: " + exercise?.name} onClick={() => change("exercises",draft.exercises.filter(item => item !== id))}>Usuń <X size={14}/></button>
          <div className="plan-targets">{[["sets","Serie",3,1,50],["reps","Powt.",10,1,1000],["rest","Przerwa (s)",90,0,3600]].map(([key,label,fallback,min,max]) =>
            <label key={key}>{label}<input type="number" inputMode="numeric" min={min} max={max} required value={draft.targets?.[id]?.[key] ?? exercise?.[key] ?? fallback}
              onChange={event => change("targets",{ ...draft.targets, [id]: { sets:exercise?.sets || 3,reps:exercise?.reps || 10,rest:exercise?.rest ?? 90,
                ...draft.targets?.[id],[key]:event.target.value === "" ? "" : Number(event.target.value) } })}/></label>)}</div>
          {draft.targets?.[id]?.repsMax && <small>Zakres powtórzeń kończy się na {draft.targets[id].repsMax}</small>}
        </div>;
      })}</div>
      <button type="button" className="secondary-cta" onClick={() => setPicking(!picking)} aria-expanded={picking}><Plus size={16}/> Dodaj ćwiczenie z bazy</button>
      {picking && <>
        <label className="search-box"><Search size={18}/><input aria-label="Szukaj ćwiczenia do planu" value={query} onChange={event => setQuery(event.target.value)} placeholder="Szukaj ćwiczenia"/></label>
        <div className="p2-grid"><label>Partia<select value={category} onChange={event => setCategory(event.target.value)}><option value="">Wszystkie</option>{[...new Set(exercises.map(item => item.category))].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Sprzęt<select value={equipment} onChange={event => setEquipment(event.target.value)}><option value="">Wszystkie</option>{[...new Set(exercises.map(item => item.equipment))].map(item => <option key={item}>{item}</option>)}</select></label></div>
        <div className="session-exercise-picker" aria-label="Wyniki katalogu planu">{available.map(exercise =>
          <button type="button" key={exercise.id} aria-label={"Dodaj do planu: " + exercise.name} onClick={() => {
            change("exercises",[...draft.exercises,exercise.id]); setPicking(false);
          }}><ExerciseThumb exercise={exercise} decorative/><span>{exercise.name}<small>{exercise.category} · {exercise.equipment}</small></span></button>)}</div>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
    <footer className="sheet-footer"><button className="primary-cta" type="submit"><Check size={18}/> Zapisz plan</button></footer>
  </>}</DraftDialogSheet>;
}
