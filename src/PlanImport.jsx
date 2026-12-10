import { useState } from "react";
import { X } from "lucide-react";
import { DraftDialogSheet } from "./DraftDialogSheet.jsx";
import { ExerciseThumb } from "./ExerciseThumb.jsx";
import { parsePlanImport } from "./planImport.js";

export function PlanImport({ exercises, onSave, onClose }) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const rows = preview?.rows || [];
  function choose(index, raw) {
    const id = raw === "@new" ? "@new" : exercises.find(row => String(row.id) === raw)?.id ?? null;
    setPreview(current => ({ ...current, rows: current.rows.map((row,i) => i === index ? { ...row,id } : row) }));
  }
  function submit(event) {
    event.preventDefault();
    try {
      if (!preview) { setPreview(parsePlanImport(text, exercises)); setError(""); return; }
      if (!preview.name.trim() || rows.some(row => row.id == null)) throw new Error("Uzupełnij nazwę planu i dopasuj ćwiczenia.");
      const additions = [];
      const entries = rows.map(row => {
        if (row.id !== "@new") return row;
        const id = crypto.randomUUID();
        additions.push({ id, name: String(row.name).trim(), category: "Inne", equipment: "Inne", ...row.targets });
        return { ...row, id };
      });
      if (new Set(entries.map(row => row.id)).size !== entries.length) throw new Error("Każde ćwiczenie może wystąpić w planie raz.");
      const plan = { id: crypto.randomUUID(), name: preview.name.trim(), days: "", duration: "", exercises: entries.map(row => row.id),
        targets: Object.fromEntries(entries.map(row => [row.id, row.targets])) };
      if (!onSave(plan,additions)) throw new Error("Nie udało się zapisać planu. Spróbuj ponownie.");
      onClose();
    } catch (cause) { setError(cause.message); }
  }
  return <DraftDialogSheet labelledBy="import-plan-title" dirty={Boolean(text)} onClose={onClose} onSubmit={submit} className="p2-form">{close => <>
    <header className="sheet-header"><h2 id="import-plan-title">{preview ? "Sprawdź dopasowanie" : "Import z GPT"}</h2><button className="icon-button" type="button" aria-label="Zamknij" onClick={close}><X size={20}/></button></header>
    <div className="sheet-body">{preview ? <>
      <label>Nazwa planu<input value={preview.name} required maxLength={140} onChange={event => setPreview({ ...preview,name:event.target.value })}/></label>
      {rows.map((row,index) => <div className="p2-card import-row" key={index}><ExerciseThumb exercise={exercises.find(item => item.id === row.id)} decorative/>
        <div><strong>{row.name}</strong><small>{row.targets.sets} × {row.targets.reps}{row.targets.repsMax ? `–${row.targets.repsMax}` : ""} · {row.targets.rest} s</small></div>
        <label>Dopasowanie<select aria-label={`Dopasowanie: ${row.name}`} value={row.id ?? ""} onChange={event => choose(index,event.target.value)}>
          <option value="">Wybierz ćwiczenie</option>
          {!!row.candidates.length && <optgroup label="Pasujące">{exercises.filter(item => row.candidates.includes(item.id)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>}
          <optgroup label="Pozostałe">{exercises.filter(item => !row.candidates.includes(item.id)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>
          <option value="@new">Dodaj jako własne</option>
        </select></label></div>)}
      <button type="button" className="secondary-cta" onClick={() => {setPreview(null);setError("");}}>Wróć do tekstu</button>
    </> : <>
      <label>Plan tekstowy lub JSON<textarea rows={7} required value={text} onChange={event => setText(event.target.value)} placeholder={"FBW A\nWyciskanie hantli na skosie – 3 × 8–12"}/></label>
      <details><summary>Obsługiwane formaty</summary><p>Nazwa planu w pierwszym wierszu, potem ćwiczenia w formacie „Nazwa – 3 × 8–12; przerwa 90 s”.</p>
        <pre className="p2-report">{'{ "version": 1, "name": "FBW A", "exercises": [{ "id": 1, "sets": 3, "reps": "8-12", "rest": 90 }] }'}</pre></details>
    </>}{error && <p className="form-error" role="alert">{error}</p>}</div>
    <footer className="sheet-footer"><button className="primary-cta" type="submit">{preview ? "Zapisz nowy plan" : "Sprawdź dopasowanie"}</button></footer>
  </>}</DraftDialogSheet>;
}
