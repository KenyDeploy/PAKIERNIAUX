import {useLayoutEffect,useRef} from "react";
import {Check,ChevronRight,History,Maximize2,NotebookPen,Repeat2,Plus} from "lucide-react";
import {ExerciseThumb} from "./ExerciseThumb";
import {activeSeriesIndex,seriesNeedsConfirmation} from "./activeSeries";
import {number} from "./training";
import {isBodyweightExercise,sessionTotals} from "./workoutSession";

export function seriesText(e,r){
  if(!r)return "—";
  const kg=r.weight==null||r.weight===""?null:number(r.weight);
  const load=kg===null?"":isBodyweightExercise(e)&&!kg?"MC · ":(isBodyweightExercise(e)?"+":"")+kg.toLocaleString("pl-PL")+" × ";
  return load+(r.reps||"—");
}
const count=e=>sessionTotals({exercises:[e]}).sets;
const goal=e=>Number(e.targetSets||e.setsGoal||1);

export function Focus({session,exercise:e,goalSets,photoSize,panel,onChoose}){
  const rail=useRef(null);
  useLayoutEffect(()=>{
    const list=rail.current, active=list?.querySelector(".selected");
    if(active)list.scrollLeft=active.offsetLeft-list.clientWidth/2+active.clientWidth/2;
  },[session.index,photoSize]);
  return <>
    <div className="rail" ref={rail}>{session.exercises.map((x,i)=>{
      const done=count(x)>=goal(x);
      return <button key={x.id} aria-label={`Ćwiczenie ${i+1} · ${x.name}${done?" · wykonane":x.skipped?" · pominięte":""}`} aria-pressed={i===session.index} className={i===session.index?"selected":""} onClick={()=>onChoose(i)}>
        {photoSize!=="hidden"?<ExerciseThumb exercise={x} className="photo" decorative/>:<b>{i+1}</b>}
        <i className={done?"filled":""}>{x.skipped?"–":done?<Check/>:photoSize==="hidden"?"":i+1}</i>
      </button>;
    })}</div>
    <div className="feature"><div className="grow"><h2>{e.name}</h2><small>{goalSets??"—"} × {e.reps}{e.repsMax?"–"+e.repsMax:""} powt. · {e.rest} s</small></div>
      {photoSize!=="hidden"&&<button className={photoSize} aria-label="Powiększ zdjęcie ćwiczenia" onClick={()=>panel("photo")}><ExerciseThumb exercise={e} className="photo" decorative eager/><Maximize2/></button>}
    </div>
    <div className="tools">
      <button onClick={()=>panel("history")}><History/>Historia</button>
      <button aria-label="Notatki" onClick={()=>panel("notes")}><NotebookPen/>Notatka{e.note?" •":""}</button>
      <button onClick={()=>panel("replace")}><Repeat2/>Zamień</button>
      {photoSize==="hidden"&&<button aria-label="Powiększ zdjęcie ćwiczenia" onClick={()=>panel("photo")}><Maximize2/></button>}
    </div>
  </>;
}

export function Overview({session,onChoose,onAdd,photoSize}){
  return <div className="session-scroll">{session.exercises.map((e,i)=>{
    const saved=count(e), done=saved>=goal(e);
    return <button className={"panel overview "+(session.index===i?"selected":"")} key={e.id} onClick={()=>onChoose(i)}>
      <div className="row">{photoSize!=="hidden"&&<ExerciseThumb exercise={e} decorative className="photo"/>}
        <div className="grow"><b>{e.name}</b><small>{e.skipped?"Pominięte":saved+" z "+goal(e)+" serii"}</small></div>
        {done?<Check/>:<ChevronRight/>}
      </div>
      {!e.skipped&&<div className="chips">{Array.from({length:Math.max(goal(e),e.sets.length)},(_,j)=>{
        const r=e.sets[j],draft=r&&!r.completed&&seriesNeedsConfirmation(r);
        return <span key={j} className={r?.completed?"ok":draft?"draft":""}>{r?.skipped?"–":r?.completed?seriesText(e,r):draft?"Szkic "+seriesText(e,r):i===session.index&&activeSeriesIndex(e)===j?"Teraz":"—"}</span>;
      })}</div>}
    </button>;
  })}<button className="secondary" onClick={onAdd}><Plus/>Dodaj ćwiczenie</button></div>;
}
