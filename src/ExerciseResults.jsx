import { History } from "lucide-react";
import { historySetLabel } from "./exerciseHistory.js";
import { seriesLabel } from "./ExerciseHistorySheet.jsx";

const dateLabel = time => new Date(time).toLocaleDateString("pl-PL");

export function SavedSeries({ session, matchingNumber }) {
  return <ul className="saved-series">{session.sets.map((row,index) => <li key={row.index+"-"+index} data-matching={row.index===matchingNumber || undefined}>
    <span>Seria {row.index}{row.index===matchingNumber && <small> · odpowiednik bieżącej</small>}</span>
    <strong>{historySetLabel(row)}</strong>
  </li>)}</ul>;
}

export function PreviousWorkout({ session, matchingNumber, onHistory }) {
  const match = matchingNumber != null && session?.sets.find(row => row.index===matchingNumber);
  return <section className="previous-workout" data-short={session?.sets.length<=2} aria-label="Poprzedni trening">
    <div className="previous-workout-heading">
      <div><h2>Poprzedni trening</h2>{session && <p>{dateLabel(session.date)} · {seriesLabel(session.sets.length)}</p>}</div>
      <button type="button" className="icon-button" aria-label="Pełna historia ćwiczenia" title="Pełna historia ćwiczenia" onClick={onHistory}><History size={21}/></button>
    </div>
    {session ? <>
      {matchingNumber != null && <p className="previous-workout-match" data-matched={Boolean(match)}>{match ? "Seria "+matchingNumber+" · "+historySetLabel(match) : "Brak serii "+matchingNumber+" w poprzednim treningu."}</p>}
      <details className="previous-workout-sets" open={session.sets.length <= 2 || undefined}><summary><span className="short-summary">Ostatnio · {dateLabel(session.date).slice(0,5)} · {seriesLabel(session.sets.length)}</span><span className="full-summary">Zapisane serie ({session.sets.length})</span></summary><SavedSeries session={session} matchingNumber={matchingNumber}/></details>
    </> : <p className="previous-workout-match">Brak zapisanych treningów tego ćwiczenia.</p>}
  </section>;
}
