import { useState } from "react";
import { X } from "lucide-react";
import { DraftDialogSheet } from "./DraftDialogSheet.jsx";

export function WorkoutNotes({ session, exercise, libraryNote, onPersist, onClose }) {
  const [values,setValues] = useState({ fixed: libraryNote || "", exercise: exercise.note || "", session: session.note || "", ...(session.checkIn || {}) });
  const [dirty,setDirty] = useState(false);
  const [error,setError] = useState("");
  function field(key) {
    return { value: values[key] || "", onChange: event => { setDirty(true); setValues({ ...values,[key]:event.target.value }); } };
  }
  return <DraftDialogSheet className="p2-form" labelledBy="workout-notes-title" dirty={dirty} onClose={onClose} onSubmit={event => {
    event.preventDefault();
    try {
      if (onPersist(data => {
        const active = data.activeSession;
        if (active?.id !== session.id || active.exercises[active.index]?.id !== exercise.id) throw new Error("Sesja lub ćwiczenie uległy zmianie.");
        const checkIn = Object.fromEntries(["feeling","sleep","energy","difficulty"].map(key => [key, String(values[key] || "").trim()]));
        return { ...data, exerciseNotes: { ...data.exerciseNotes, [exercise.id]: values.fixed.trim() }, activeSession: {
          ...active, note: values.session.trim(), checkIn,
          exercises: active.exercises.map((item,index) => index === active.index ? { ...item,note:values.exercise.trim() } : item),
        }};
      })) onClose();
      else setError("Nie udało się zapisać notatek.");
    } catch (cause) { setError(cause.message); }
  }}>{close => <>
    <header className="sheet-header"><h2 id="workout-notes-title">Notatki</h2><button className="icon-button" type="button" aria-label="Zamknij" onClick={close}><X size={20}/></button></header>
    <div className="sheet-body">
      <label>Stała notatka do ćwiczenia<textarea {...field("fixed")}/></label>
      <label>Notatka z wykonania ćwiczenia<textarea {...field("exercise")}/></label>
      <label>Notatka z treningu<textarea {...field("session")}/></label>
      <details><summary>Samopoczucie (opcjonalne)</summary><div className="p2-grid">
        {[["feeling","Samopoczucie"],["sleep","Sen"],["energy","Energia"],["difficulty","Trudność"]].map(([key,title]) =>
          <label key={key}>{title}<input {...field(key)}/></label>)}</div></details>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div><footer className="sheet-footer"><button type="submit" className="primary-cta">Zapisz notatki</button></footer>
  </>}</DraftDialogSheet>;
}
