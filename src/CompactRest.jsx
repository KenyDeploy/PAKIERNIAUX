import { useState } from "react";
import { Ellipsis, SkipForward, Timer } from "lucide-react";
import { formatClock } from "./trainingClock.js";

export function CompactRest({ session, seconds, exerciseName, onAction, onSettings }) {
  const [error,setError]=useState(false);
  const other=session.restExerciseName && session.restExerciseName!==exerciseName;
  function run(action) {
    try { setError(!onAction(action)); }
    catch { setError(true); }
  }
  return <section className="compact-rest is-running" aria-label="Przerwa między seriami">
    <div className="lite-rest-row"><Timer size={19}/><span>{other ? "Przerwa po: "+session.restExerciseName : "Przerwa"}{session.restPausedRemainingMs!=null && " · pauza"}</span>
      <b role="timer" aria-live="off">{formatClock(seconds)}</b>
      <button type="button" className="rest-extend" aria-label="Wydłuż przerwę o 15 sekund" onClick={()=>run("extend")}>+15 s</button>
      <button type="button" className="icon-button" aria-label={other ? "Zakończ przerwę poprzedniego ćwiczenia" : "Pomiń przerwę"} onClick={()=>run("skip")}><SkipForward size={18}/></button>
      <button type="button" className="icon-button" aria-label="Opcje przerwy" onClick={onSettings}><Ellipsis size={19}/></button>
    </div>
    {error && <p className="form-error" role="alert">Nie zapisano zmiany przerwy.</p>}
  </section>;
}
