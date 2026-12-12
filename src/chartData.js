import { exerciseHistory } from "./exerciseHistory.js";
export function exerciseChartPoints(sessions, key="weight", repetitions = null) {
 return [...sessions].sort((a,b)=>a.date-b.date).flatMap(s=>{
  const rows = key === "weight" && repetitions != null ? s.sets.filter(row => row.reps === repetitions) : s.sets;
  const weights = rows.filter(row => row.weight != null).map(row => row.weight);
  const estimates = rows.filter(row => row.weight > 0 && row.reps <= 10).map(row => row.reps === 1 ? row.weight : row.weight * (1 + row.reps / 30));
  const value = key === "volume" ? s.hasLoad ? s.volume : null
    : key === "reps" ? Math.max(...rows.map(row => row.reps))
    : key === "1rm" ? estimates.length ? Math.max(...estimates) : null : weights.length ? Math.max(...weights) : null;
  return value==null?[]:[{date:new Date(s.date).toLocaleDateString("pl-PL"),time:s.date,value}];
 });
}
export function workoutVolumePoints(workouts) {
 return workouts.flatMap(w=>{
  const entries=[...new Set((w.exercises||[]).map(e=>e.id))].flatMap(id=>exerciseHistory([w],id));
  const loaded=entries.filter(s=>s.hasLoad);
  if(!loaded.length)return [];
  const time=loaded[0].date;
  return time>Date.now()?[]:[{time,date:new Date(time).toLocaleDateString("pl-PL"),value:loaded.reduce((sum,s)=>sum+s.volume,0)}];
 }).sort((a,b)=>a.time-b.time);
}
