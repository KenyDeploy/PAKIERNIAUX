import { Settings2 } from "lucide-react";
import { RestControls } from "./RestControls";
import { formatClock } from "./trainingClock.js";

export function CompactRest({ session, seconds, exerciseName, onAction, onSettings }) {
  const other = session.restExerciseName && session.restExerciseName !== exerciseName;
  return <section className="compact-rest is-running" aria-label="Przerwa między seriami">
    <div className="compact-rest-heading">
      <span>{other ? "Przerwa po: " + session.restExerciseName : "Przerwa"}{session.restPausedRemainingMs != null && " · pauza"}</span><b role="timer" aria-live="off">{formatClock(seconds)}</b>
      <button type="button" aria-label="Ustawienia przerwy" onClick={onSettings}><Settings2 size={18}/></button>
    </div>
    <RestControls session={session} onAction={onAction}/>
  </section>;
}
