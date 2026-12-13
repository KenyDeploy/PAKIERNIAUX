import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Minus, Plus, Trash2, Trophy, X } from "lucide-react";
import { validSet } from "./training.js";
import { activeSeriesIndex, appendSeries, canAppendSeries, changeExerciseSeries, removeSeries, selectSeries, seriesSuggestion, seriesNeedsConfirmation, seriesReference, steppedSeriesValue, updateSeriesField } from "./activeSeries.js";
import { DialogSheet } from "./DialogSheet";
import { confirmationRow, isBodyweightExercise } from "./workoutSession.js";
import { liveComparison, liveRecords, recordDelta } from "./performanceRecords.js";
import {seriesText} from "./SessionViews";
import {ChevronRight,List,Square,Timer} from "lucide-react";
import { SeriesPad } from "./SeriesPad.jsx";

export function ActiveSetEditor({ exercise, targetSets = exercise.targetSets, exerciseIndex, sessionId, onPersist, onConfirm, restModule, summary, children, onNext, last, onFinish, onRest, onFeedback, previous = [], history = [] }) {
  const [pad,setPad] = useState(null);
  const touchPad = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches;
  const [editing, setEditing] = useState(null);

  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState("");
  const list = useRef(null);

  const pending = activeSeriesIndex(exercise);
  const currentIndex = editing ? exercise.sets.findIndex((row,index) => editing.id != null ? row.id === editing.id : index === editing.index) : pending;
  const source = exercise.sets[currentIndex];
  const row = source && editing ? {...source,...editing.values} : source;
  const bodyweight = isBodyweightExercise(exercise);
  const suggestion = !editing && row && (row.weightSuggested || row.repsSuggested) ? seriesSuggestion(exercise,previous,currentIndex) : null;
  const records = useMemo(() => liveRecords(exercise,history),[exercise,history]);
  const savedEdit = Boolean(editing && source?.completed);
  const persist = transform => {
    try {
      const saved = onPersist(data => changeExerciseSeries(data,sessionId,exercise.id,exerciseIndex,transform));
      setError(saved ? "" : "Nie zapisano zmiany. Spróbuj ponownie.");
      return saved;
    } catch (cause) { setError(cause.message); return false; }
  };
  useEffect(()=>{
    const active=list.current?.querySelector(".tr.active");
    if(!active||summary)return;
    const table=list.current, scroller=table.closest(".session-scroll");
    table.scrollTop=Math.max(0,active.offsetTop-88);
    if(!scroller)return;
    const dy=active.getBoundingClientRect().bottom-scroller.getBoundingClientRect().bottom;
    if(dy>0)scroller.scrollTop+=dy+6;
  },[currentIndex,summary]);
  const savedIndex=useRef(null);
  useEffect(()=>{
    const index=savedIndex.current;
    if(index==null||!exercise.sets[index]?.completed)return;
    const hits=records.get(index);
    onFeedback(hits?.length?"Nowy rekord · "+recordDelta(hits[0]):liveComparison(exercise.sets[index],index,history[0])||"Zapisano serię");
    savedIndex.current=null;
  },[exercise,records,history,onFeedback]);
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

    if (onConfirm(currentIndex,editing) === false) {setError("Nie udało się zapisać serii. Wpisy pozostają w edytorze.");return;}
    savedIndex.current=currentIndex; setPad(null);setEditing(null);setError("");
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
  function choose(index){
    if(editing&&Object.keys(editing.values).length&&!window.confirm("Odrzucić niezapisane zmiany serii?"))return;
    const item=exercise.sets[index];
    if(item.completed) setEditing({...seriesReference(exercise,index),expected:JSON.stringify(item),values:{}});
    else if(persist(current=>selectSeries(current,index)))setEditing(null);
    setError("");
  }
  const action=savedEdit?"Zapisz zmiany":"Zapisz serię "+(currentIndex+1);
  const canEdit=row&&!exercise.skipped;
  return <>
    <div className="session-scroll" hidden={summary}>
      {children}
      <div className="table" ref={list} aria-label="Twoje serie">
        <div className="tr"><small>Seria</small><small>Ostatnio</small><small>Dziś</small><span/></div>
        {Array.from({length:Math.max(Number(targetSets)||1,exercise.sets.length)},(_,i)=>{
          const item=exercise.sets[i],old=previous.find((r,j)=>(r.index??j+1)===i+1);
          const active=i===currentIndex&&!exercise.skipped;
          const Row=item&&!item.skipped&&!exercise.skipped?"button":"div";
          return <Row key={item?.id??i} className={"tr "+(active?"active":"")} data-series-index={i}
            {...(Row==="button"?{"aria-label":(item.completed?"Edytuj serię ":"Seria ")+(i+1),onClick:()=>active?setPad("weight"):choose(i)}:{})}>
            <span>{i+1}</span><span>{seriesText(exercise,old)}</span>
            <b>{item?.completed?seriesText(exercise,item):active?"Teraz":item&&seriesNeedsConfirmation(item)?"Szkic":"—"}</b>
            {item?.completed?records.has(i)?<Trophy/>:<Check/>:active?<i className="dot"/>:<i/>}
          </Row>;
        })}
      </div>
      {savedEdit&&<button className="link" onClick={()=>{setEditing(null);setError("")}}>Anuluj edycję</button>}
      {!exercise.skipped&&!row&&<button className="link" onClick={()=>persist(current=>{
        if(!canAppendSeries(current))throw new Error("Zapisz lub usuń bieżący szkic.");
        return appendSeries(current,previous);
      })}><Plus/>Dodaj serię</button>}
    </div>
    <footer className="dock">
      {!summary&&canEdit&&<>
        <div className="between hint">
          <span>{savedEdit?"Edycja serii "+(currentIndex+1):suggestion?(row.weightSuggested&&row.repsSuggested?"Sugestia":row.weightSuggested?"Ciężar":"Powtórzenia")+(suggestion.historical?" z historii":" z tej sesji"):row.repsSuggested?"Cel z planu":"Twój wpis"}</span>
          <label>RIR <select aria-label="RIR opcjonalny" value={row.rir??""} onChange={event=>change("rir",event.target.value)}><option value="">–</option>{Array.from({length:11},(_,i)=><option key={i}>{i}</option>)}</select></label>
          <button className="icon" aria-label={"Usuń serię "+(currentIndex+1)} onClick={()=>requestDelete(currentIndex)}><Trash2/></button>
        </div>
        <div className="pair counters">{[["weight",bodyweight?"Dodatkowe kg":"Ciężar · kg","Ciężar","decimal"],["reps","Powtórzenia","Powtórzenia","numeric"]].map(([field,label,accessible,inputMode])=>
          <div key={field}><small>{label}</small><div className="between">
            <button className="icon" aria-label={"Zmniejsz "+accessible.toLowerCase()+" serii "+(currentIndex+1)} onClick={()=>step(field,-1)}><Minus/></button>
            <input className="value" data-long={String(row[field]??"").length>=5} aria-label={accessible+" serii "+(currentIndex+1)} inputMode={touchPad?"none":inputMode}
              onPointerDown={event=>{if(touchPad&&event.pointerType==="touch")event.preventDefault()}}
              onClick={()=>{if(touchPad)setPad(field)}} onKeyDown={event=>{if(event.key==="Enter")touchPad?setPad(field):confirm()}}
              value={String(row[field]??"").replace(".",",")} placeholder="—" onChange={event=>change(field,event.target.value)}/>
            <button className="icon" aria-label={"Zwiększ "+accessible.toLowerCase()+" serii "+(currentIndex+1)} onClick={()=>step(field,1)}><Plus/></button>
          </div></div>)}</div>
      </>}
      {restModule||<button className="rest ready" onClick={onRest}><Timer/>Przerwa · {exercise.rest} s <ChevronDown/></button>}
      {summary?<button className="primary" onClick={onFinish}><Square/>Zakończ trening</button>:
        <div className="savebar">
          {canEdit?<button className="primary set-confirm" aria-label={savedEdit?action:"Zatwierdź serię "+(currentIndex+1)} onClick={confirm}><Check/>{action}</button>:
            <button className="primary" onClick={onNext}>{last?"Podsumuj trening":"Następne ćwiczenie"}<ChevronRight/></button>}
          {canEdit&&<button className="icon" aria-label={last?"Podsumuj trening":"Następne ćwiczenie"} onClick={onNext}>{last?<List/>:<ChevronRight/>}</button>}
        </div>}
      {error&&!removing&&!pad&&<p className="form-error" role="alert">{error}</p>}
    </footer>
    {pad && row && <SeriesPad key={row.id??currentIndex} initial={pad} row={row} number={currentIndex+1}
      weightLabel={bodyweight?"Dodatkowe kg":"Ciężar (kg)"} onChange={change} onClose={()=>setPad(null)} onSave={confirm} action={action} error={error}/>}
    {removing && <DialogSheet labelledBy="remove-series-title" onClose={() => setRemoving(null)} className="remove-series-sheet">
      <header className="sheet-header"><h2 id="remove-series-title">Usunąć serię {removing.number}?</h2><button type="button" className="icon-button" aria-label="Anuluj usuwanie serii" onClick={() => setRemoving(null)}><X size={20}/></button></header>
      <div className="sheet-body"><p>Wpisane wartości zostaną usunięte z bieżącej sesji.</p>{error && <p className="form-error" role="alert">{error}</p>}</div>
      <footer className="sheet-footer"><button type="button" className="workout-menu-action session-remove-action" onClick={() => erase(removing,true)}>Potwierdź usunięcie serii</button></footer>
    </DialogSheet>}
  </>;
}
