import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Minus, Pencil, Plus, Trash2, Trophy, X } from "lucide-react";
import { validSet } from "./training.js";
import { activeSeriesIndex, appendSeries, canAppendSeries, changeExerciseSeries, removeSeries, selectSeries, seriesSuggestion, seriesNeedsConfirmation, seriesReference, steppedSeriesValue, updateSeriesField } from "./activeSeries.js";
import { DialogSheet } from "./DialogSheet";
import { confirmationRow, isBodyweightExercise, seriesResultLabel } from "./workoutSession.js";
import { liveComparison, liveRecords, recordDelta } from "./performanceRecords.js";
import "./ActiveSetEditor.css";
import { SeriesPad } from "./SeriesPad.jsx";

export function ActiveSetEditor({ exercise, targetSets = exercise.targetSets, exerciseIndex, sessionId, onPersist, onConfirm, restModule, previous = [], history = [] }) {
  const [pad,setPad] = useState(null);
  const touchPad = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches;
  const [editing, setEditing] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState("");
  const list = useRef(null);
  const revealNext = useRef(false);
  const pending = activeSeriesIndex(exercise);
  const currentIndex = editing ? exercise.sets.findIndex((row,index) => editing.id != null ? row.id === editing.id : index === editing.index) : pending;
  const source = exercise.sets[currentIndex];
  const row = source && editing ? {...source,...editing.values} : source;
  const bodyweight = isBodyweightExercise(exercise);
  const suggestion = !editing && row && (row.weightSuggested || row.repsSuggested) ? seriesSuggestion(exercise,previous,currentIndex) : null;
  const completed = exercise.sets.map((row,index) => ({row,index})).filter(({row}) => row.completed && !row.skipped);
  const recent = completed.reduce((latest,item) => !latest || (item.row.confirmedAt ?? 0) >= (latest.row.confirmedAt ?? 0) ? item : latest,null);
  const records = useMemo(() => liveRecords(exercise,history),[exercise,history]);
  const savedEdit = Boolean(editing && source?.completed);
  const persist = transform => {
    try {
      const saved = onPersist(data => changeExerciseSeries(data,sessionId,exercise.id,exerciseIndex,transform));
      setError(saved ? "" : "Nie zapisano zmiany. Spróbuj ponownie.");
      return saved;
    } catch (cause) { setError(cause.message); return false; }
  };
  useEffect(() => {
    if (!revealNext.current) return;
    revealNext.current = false;
    const frame = window.requestAnimationFrame(() => list.current?.querySelector(".set-confirm")?.scrollIntoView?.({block:"nearest"}));
    return () => window.cancelAnimationFrame(frame);
  },[currentIndex,exercise.sets.length,editing?.id]);
  useEffect(() => {
    const node = list.current, viewport = window.visualViewport;
    let frame;
    const reveal = () => {
      const focused = document.activeElement;
      if (!node?.contains(focused) || focused.tagName !== "INPUT" || focused.inputMode === "none") return;
      const scroller = node.closest(".content");
      const bounds = scroller.getBoundingClientRect(), field = focused.getBoundingClientRect();
      const save = focused.closest(".set-row")?.querySelector(".set-confirm")?.getBoundingClientRect();
      const wantedBottom = save && save.bottom - field.top < bounds.height - 16 ? save.bottom : field.bottom;
      if (field.top < bounds.top + 8) scroller.scrollBy({top:field.top-bounds.top-8,behavior:"instant"});
      else if (wantedBottom > bounds.bottom - 8) scroller.scrollBy({top:wantedBottom-bounds.bottom+8,behavior:"instant"});
    };
    const queue = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => { frame = window.requestAnimationFrame(reveal); });
    };
    viewport?.addEventListener("resize",queue);
    viewport?.addEventListener("scroll",queue);
    node?.addEventListener("focusin",queue);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize",queue);
      viewport?.removeEventListener("scroll",queue);
      node?.removeEventListener("focusin",queue);
    };
  },[]);
  function change(field,value) {
    if (editing) setEditing(current => ({...current,values:{...current.values,[field]:value}}));
    else return persist(current => updateSeriesField(current,currentIndex,field,value));
  }
  function step(field,direction) {
    try { change(field,steppedSeriesValue(row[field],field,direction,Number(exercise.weightStep) || 2.5)); }
    catch (cause) { setError(cause.message); }
  }
  function confirm() {
    if (!validSet(confirmationRow(exercise,row))) {setError(bodyweight ? "Wpisz poprawną liczbę powtórzeń i opcjonalne obciążenie." : "Wpisz ciężar i pełną liczbę powtórzeń większą od zera.");return;}
    if (String(row.rir ?? "").trim() && (!Number.isInteger(Number(row.rir)) || Number(row.rir) < 0 || Number(row.rir) > 10)) {setError("RIR powinien wynosić od 0 do 10.");return;}
    revealNext.current = true;
    if (onConfirm(currentIndex,editing) === false) {revealNext.current=false;setError("Nie udało się zapisać serii. Wpisy pozostają w edytorze.");return;}
    setEditing(null);setExpanded(false);setError("");
    if (list.current?.contains(document.activeElement) && document.activeElement?.tagName==="INPUT") document.activeElement.blur();
  }
  function erase(reference,confirmed=false) {
    if (persist(current => removeSeries(current,reference,confirmed))) {setRemoving(null);setEditing(null);}
  }
  function requestDelete(index) {
    const reference=seriesReference(exercise,index);
    setError("");
    if (seriesNeedsConfirmation(exercise.sets[index])) setRemoving({...reference,number:index+1});
    else erase(reference);
  }
  function performance(row,index) {
    const hits = records.get(index);
    return <span className="series-performance"><small>{liveComparison(row,index,history[0])}</small>
      {hits && <span className="series-record" title="Rekord tymczasowy do zapisania treningu"><Trophy size={14} aria-hidden="true"/>
        {hits.length > 1 ? `Nowe rekordy (${hits.length})` : "Nowy rekord"} · {recordDelta(hits[0])}</span>}</span>;
  }
  function listRow(row,index) {
    return <div key={row.id ?? index} className={"series-entry series-compact "+(row.completed?"completed":"waiting")} data-series-index={index} data-series-id={row.id}>
      <div className="series-result"><b>Seria {index+1}</b><span>{seriesResultLabel(exercise,row)}{row.rir != null && row.rir !== "" ? " · RIR "+row.rir : ""}</span>
        {row.completed && !exercise.skipped && performance(row,index)}</div>
      <button type="button" disabled={exercise.skipped} aria-label={"Edytuj serię "+(index+1)} onClick={() => {
        if (row.completed) {
          revealNext.current=true;
          setEditing({...seriesReference(exercise,index),expected:JSON.stringify(row),values:{}});
          setExpanded(false);
        } else if (persist(current => selectSeries(current,index))) setEditing(null);
      }}><Pencil size={17}/></button>
      <button type="button" disabled={exercise.skipped} aria-label={"Usuń serię "+(index+1)} onClick={() => requestDelete(index)}><Trash2 size={17}/></button>
    </div>;
  }
  const otherDrafts = exercise.sets.map((row,index) => ({row,index})).filter(({row,index}) => !row.completed && !row.skipped && index !== pending);
  return <div className="active-set-editor growing-series-list" ref={list}>
    {completed.length > 0 && <section className="completed-series">
      <button className="completed-series-toggle" type="button" aria-expanded={expanded} onClick={() => setExpanded(value=>!value)}>
        <span>Wykonane serie ({completed.length})</span><Check size={18}/><ChevronDown size={18}/>
      </button>
      {expanded && <div>{completed.map(({row,index}) => listRow(row,index))}</div>}
      {!expanded && recent && !exercise.skipped && <p className="series-live-summary" role="status" key={recent.row.id ?? recent.index}>{performance(recent.row,recent.index)}</p>}
    </section>}
    {otherDrafts.length > 0 && <details className="other-drafts"><summary>Pozostałe szkice ({otherDrafts.length})</summary>{otherDrafts.map(({row,index}) => listRow(row,index))}</details>}
    {restModule}
    {row && !exercise.skipped && <div className="series-entry set-row active" data-series-index={currentIndex} data-series-id={row.id}>
      <div className="set-row-heading"><b>Seria {currentIndex+1}{Number(targetSets) >= currentIndex+1 ? " / "+targetSets : ""}{savedEdit ? " · edycja" : ""}</b>
        <details className="p2-rir" key={row.id ?? currentIndex}><summary aria-label="RIR opcjonalny">RIR {String(row.rir ?? "") || "· opcjonalnie"} <ChevronDown size={14}/></summary><label>Powtórzenia w zapasie<input type="number" min="0" max="10" inputMode="numeric" value={row.rir ?? ""} onChange={event => change("rir",event.target.value)}/></label></details>
        {!savedEdit && <button type="button" className="series-delete" aria-label={"Usuń serię "+(currentIndex+1)} onClick={() => requestDelete(currentIndex)}><Trash2 size={16}/></button>}
      </div>
      {!savedEdit && <p className="series-suggestion">{suggestion ? <>{row.weightSuggested && row.repsSuggested ? "Podpowiedź" : row.weightSuggested ? "Ciężar" : "Powtórzenia"} {suggestion.historical ? "z poprzedniego treningu" : "z ostatniej serii tej sesji"}</> : "Wpisz wynik serii"}</p>}
      <div className="set-fields">{[["weight",bodyweight?"Dodatkowe kg":"Ciężar (kg)","Ciężar","decimal"],["reps","Powtórzenia","Powtórzenia","numeric"]].map(([field,label,accessible,inputMode]) => <label key={field}>{label}<span className="series-stepper">
        <button type="button" aria-label={"Zmniejsz "+accessible.toLowerCase()+" serii "+(currentIndex+1)} onClick={() => step(field,-1)}><Minus size={18}/></button>
        <input aria-label={accessible+" serii "+(currentIndex+1)} autoComplete="off" inputMode={touchPad ? "none" : inputMode} type="text"
          onPointerDown={event=>{if(touchPad && event.pointerType==="touch") event.preventDefault();}}
          onClick={()=>{if(touchPad)setPad(field);}}
          onKeyDown={event=>{if(touchPad && event.key==="Enter")setPad(field);}} value={row[field] ?? ""} onChange={event => change(field,event.target.value)} placeholder={field==="weight"&&bodyweight ? "0" : "—"}/>
        <button type="button" aria-label={"Zwiększ "+accessible.toLowerCase()+" serii "+(currentIndex+1)} onClick={() => step(field,1)}><Plus size={18}/></button>
      </span></label>)}</div>
      <button type="button" className="set-confirm" aria-label={"Zatwierdź serię "+(currentIndex+1)} onClick={confirm}><Check size={20}/>{savedEdit?"Zapisz zmiany":"Zapisz serię"}</button>
      {savedEdit && <button type="button" className="series-cancel" onClick={() => {setEditing(null);setError("");}}>Anuluj edycję</button>}
    </div>}
    {!exercise.skipped && !row && <button type="button" className="add-set" onClick={() => {
      revealNext.current=true;
      if (!persist(current => {
        if (!canAppendSeries(current)) throw new Error("Zapisz lub usuń bieżący szkic.");
        return appendSeries(current,previous);
      })) revealNext.current=false;
    }}><Plus size={18}/> Dodaj serię</button>}
    {pad && row && <SeriesPad key={row.id ?? currentIndex} initial={pad} row={row} number={currentIndex+1}
      weightLabel={bodyweight?"Dodatkowe kg":"Ciężar (kg)"} onChange={change} onClose={()=>setPad(null)} error={error}/>}
    {error && !removing && !pad && <p className="form-error" role="alert">{error}</p>}
    {removing && <DialogSheet labelledBy="remove-series-title" onClose={() => setRemoving(null)} className="remove-series-sheet">
      <header className="sheet-header"><h2 id="remove-series-title">Usunąć serię {removing.number}?</h2><button type="button" className="icon-button" aria-label="Anuluj usuwanie serii" onClick={() => setRemoving(null)}><X size={20}/></button></header>
      <div className="sheet-body"><p>Wpisane wartości zostaną usunięte z bieżącej sesji.</p>{error && <p className="form-error" role="alert">{error}</p>}</div>
      <footer className="sheet-footer"><button type="button" className="workout-menu-action session-remove-action" onClick={() => erase(removing,true)}>Potwierdź usunięcie serii</button></footer>
    </DialogSheet>}
  </div>;
}
