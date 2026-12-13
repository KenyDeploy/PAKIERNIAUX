import { useState } from "react";
import { Delete, Check, X } from "lucide-react";
import { DialogSheet } from "./DialogSheet.jsx";

// Draft edits follow exactly the same save path as a hardware keyboard.
// Selecting a field prepares replacement. Backspace always removes one digit.
export function SeriesPad({ initial, row, number, weightLabel, onChange, onClose, onSave, action, error }) {
  const [field,setField] = useState(initial);
  const [replace,setReplace] = useState(true);
  function choose(key) { setField(key); setReplace(true); }
  function type(key) {
    const raw = String(row[field] ?? "").replace(".",",");
    let value = replace ? "" : raw;
    if (key === "delete") value = raw.slice(0,-1);
    else if (key === ",") {
      if (field!=="weight" || value.includes(",")) return;
      value = (value || "0") + ",";
    } else value += key;
    if (value.length > 10) return;
    if (onChange(field,value)!==false) setReplace(false);
  }
  return <DialogSheet labelledBy="pad-title" className="series-pad" onClose={onClose}>
    <header className="sheet-header"><h2 id="pad-title">Seria {number}</h2>
      <button type="button" className="icon-button" aria-label="Zamknij klawiaturę" onClick={onClose}><X size={20}/></button>
    </header>
    <div className="sheet-body">
      <div className="pad-values">{[["weight",weightLabel],["reps","Powtórzenia"]].map(([key,title])=>
        <button type="button" key={key} aria-pressed={field===key} onClick={()=>choose(key)}>
          {title}<b aria-live="polite" data-replace={field===key && replace}>{String(row[key] ?? "").replace(".",",") || "—"}</b>
        </button>)}</div>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="pad-digits">{["1","2","3","4","5","6","7","8","9",",","0","delete"].map(key=>
        <button type="button" key={key} aria-label={key==="delete"?"Usuń cyfrę":key} disabled={key==="," && field==="reps"} onClick={()=>type(key)}>
          {key==="delete"?<Delete size={22}/>:key}
        </button>)}</div>
    </div>
    <footer className="sheet-footer"><button type="button" className="primary-cta" onClick={onSave}><Check size={19}/>{action}</button></footer>
  </DialogSheet>;
}
