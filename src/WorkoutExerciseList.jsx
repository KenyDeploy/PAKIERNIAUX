import { Check, ChevronRight, SkipForward, X } from "lucide-react";
import { DialogSheet } from "./DialogSheet.jsx";
import { ExerciseThumb } from "./ExerciseThumb.jsx";

export function WorkoutExerciseList({ session, onSelect, onClose }) {
  return <DialogSheet labelledBy="session-list-title" onClose={onClose} className="workout-options-sheet">
    <header className="sheet-header"><h2 id="session-list-title">Ćwiczenia w sesji</h2><button type="button" className="icon-button" aria-label="Zamknij listę ćwiczeń" onClick={onClose}><X size={20}/></button></header>
    <div className="sheet-body session-exercise-picker" aria-label="Lista ćwiczeń w sesji">{session.exercises.map((exercise,index) => {
      const completed = exercise.sets.filter(row => row.completed && !row.skipped).length;
      const active = session.index === index;
      return <button type="button" key={`${exercise.id}-${index}`} aria-current={active ? "step" : undefined} onClick={() => { if (onSelect(index)) onClose(); }}>
        <ExerciseThumb exercise={exercise} decorative/>
        <span><b>{exercise.name}</b><small>{exercise.skipped ? "Pominięte · " : ""}{completed} / {exercise.targetSets ?? "—"} serii{active ? " · bieżące" : ""}</small></span>
        {exercise.skipped ? <SkipForward size={18}/> : active ? <Check size={18}/> : <ChevronRight size={18}/>}
      </button>;
    })}</div>
  </DialogSheet>;
}
