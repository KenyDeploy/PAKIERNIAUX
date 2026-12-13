import React, { useMemo } from "react";
import { Utensils, ArrowUpRight, Settings2 } from "lucide-react";
import { exerciseHistoryIndex } from "./exerciseHistory";
import { exerciseChartPoints } from "./chartData";
import { sessionProgress } from "./workoutSession";
import { Balance } from "./Balance";
import { Check, ChevronRight, Droplets, Dumbbell, Plus, Scale } from "lucide-react";
import { dashboardMetrics, dashboardPlan } from "./dashboard.js";
import { dateKey, planName, trainingAttendance, weekDates } from "./training.js";

import { MiniChart } from "./MiniChart.jsx";

const number = value => value.toLocaleString("pl-PL",{maximumFractionDigits:1});
const counted = (value,forms) => value+" "+forms[value===1 ? 0 : [2,3,4].includes(value%10) && ![12,13,14].includes(value%100) ? 1 : 2];
const weekdays = ["Pn","Wt","Śr","Cz","Pt","So","Nd"];
function summary(data, today) {
  const attendance = trainingAttendance(data.workouts,data.completedDays);
  const days = weekDates(new Date(today+"T12:00:00"));
  const count = data.workouts.filter(row => days.includes(dateKey(row.completedAt))).length + attendance.manualDays.filter(day => days.includes(day)).length;
  return {attendance,days,count};
}

const fmt = number;
function Bar({a,b}){return b>0&&a!=null?<div className="bar"><i style={{width:Math.min(100,a/b*100)+'%'}}/></div>:null}
function Plot({values,mini=false,labels=[]}){let id=React.useId().replace(/:/g,'')
 if(values.length<2)return mini?null:<p>Wykres od drugiego wyniku</p>
 let lo=Math.min(...values),hi=Math.max(...values),w=mini?110:320,h=mini?36:116
 const pts=values.map((v,i)=>[6+i*(w-12)/(values.length-1),hi===lo?h/2:8+(hi-v)/(hi-lo)*(h-16)])
 const path='M'+pts.map(a=>a.join(',')).join(' L')
 return <div className={mini?'mini':'plot'}><svg role="img" aria-label={values.map(fmt).join(', ')} viewBox={'0 0 '+w+' '+h}><defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".18"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
 {!mini&&[8,h/2,h-8].map(y=><path key={y} d={'M0 '+y+'h'+w} stroke="var(--line)" strokeDasharray="3 4"/>)}
 <path d={path+' V'+h+' H6 Z'} fill={'url(#'+id+')'}/><path d={path} fill="none" stroke="currentColor" strokeWidth={mini?2:2.7} strokeLinecap="round" strokeLinejoin="round"/>
 {pts.map(([x,y],i)=>mini&&i<pts.length-1?null:<circle key={i} cx={x} cy={y} r={i===pts.length-1?4:3} fill={i===pts.length-1?'currentColor':'var(--panel)'} stroke="currentColor" strokeWidth="2"/>)}</svg>{!mini&&<div className="between"><small>{labels[0]}</small><small>{labels.at(-1)}</small></div>}</div>}
export function HomeDashboard({ nickname, widgets={}, onSettings, onStrength, plans, selectedPlanId, activeSession, workouts, completedDays, measurements, today, water,
  onStart, onPlans, onHistory, onRegularity, onBody, onWater, setup, exercises, meals, nutritionGoals, onFood, onMeal, weeklyGoal = 3 }) {
  const {plan} = dashboardPlan(plans,selectedPlanId,activeSession,today,workouts);
  const entries = activeSession ? activeSession.exercises : (plan?.exercises || []).map(id => exercises.find(item => item.id === id)).filter(Boolean);
  const canStart = Boolean(activeSession || entries.length);
  const startLabel = activeSession ? "Wznów trening" : canStart ? "Rozpocznij trening" : plan ? "Uzupełnij plan" : "Utwórz plan";
  const {attendance,days,count} = summary({workouts,completedDays},today);
  const readings = measurements.filter(row=>row.date && row.date<=today && Number(row.weight)>0).sort((a,b)=>b.date.localeCompare(a.date));
  const measured=readings[0], previous=readings.find(row=>row.date!==measured?.date);
  const difference=previous ? Number(measured.weight)-Number(previous.weight) : null;
  const progress=activeSession && sessionProgress(activeSession);
  const recent=useMemo(()=>{
    const histories=exerciseHistoryIndex(workouts);
    const latest=exercises.map(e=>({e,h:histories.get(String(e.id))})).filter(x=>x.h?.length).sort((a,b)=>b.h[0].date-a.h[0].date)[0];
    if(!latest) return null;
    const {e,h}=latest;
    const best=h[0].sets.filter(s=>s.weight>0).sort((a,b)=>b.weight-a.weight)[0];
    const points=exerciseChartPoints(h,best?"weight":"reps",best?.reps);
    return points.length?{e,points,best}:null;
  },[workouts,exercises]);
  const date=new Date(today+"T12:00:00").toLocaleDateString("pl-PL",{weekday:"long",day:"numeric",month:"short"});
  return <div className="native dashboard">
    <div className="between headline"><h1>Dziś{nickname?<small>{nickname}</small>:null}</h1><button className="date-link" onClick={onRegularity}>{date.charAt(0).toUpperCase()+date.slice(1)} <ChevronRight/></button></div>
    <div className="pair">
      <button className="panel hero" aria-label={activeSession?"Wznów rozpoczęty trening":startLabel} onClick={()=>canStart?onStart(plan):onPlans()}>
        <div className="between"><Dumbbell/><span className="go"><ArrowUpRight/></span></div>
        <div><small>{startLabel}</small><h2>{plan?planName(plan.name):"Pierwszy trening"}</h2></div>
        <span>{activeSession?progress.sets+" z "+progress.target+" serii":counted(entries.length,["ćwiczenie","ćwiczenia","ćwiczeń"])}</span>
        {activeSession&&<Bar a={progress.sets} b={progress.target}/>}
      </button>
      {widgets.weight!==false?<button className="panel weight" onClick={onBody}>
        <div className="between"><small><Scale/> Masa ciała</small><ChevronRight/></div>
        <h3>{measured?number(Number(measured.weight)):"—"} <small>kg</small></h3>
        <Plot mini values={readings.slice(0,7).map(m=>Number(m.weight)).reverse()}/>
        <small>{difference!=null?(difference>0?"+":"")+number(difference)+" kg od pomiaru":measured?"Ostatni pomiar":"Dodaj pomiar"}</small>
      </button>:<button className="panel" onClick={onPlans}><Dumbbell/><h2>Moje plany</h2></button>}
    </div>
    <button className="panel week" onClick={onRegularity}><div className="between"><b>Ten tydzień</b><span>{count} z {counted(weeklyGoal,["treningu","treningów","treningów"])} <ChevronRight/></span></div>
    <div className="days">{days.map((d,i)=><div className={d===today?'now':''} key={d}><small>{weekdays[i]}</small><i className={attendance.dates.includes(d)?'filled':''}>{attendance.dates.includes(d)?<Check/>:+d.slice(-2)}</i></div>)}</div></button>
    {widgets.food!==false&&<div className="panel energy"><div className="between"><button className="label" onClick={onFood}><Utensils/> Jedzenie</button><button className="icon soft" aria-label="Dodaj posiłek" onClick={onMeal}><Plus/></button></div><button onClick={onFood} className="full"><Balance rows={meals} goals={nutritionGoals}/></button></div>}
    {widgets.strength!==false&&recent&&<button className="line panel" onClick={()=>onStrength(recent.e.id)}><div className="grow"><small>{recent.e.name}{recent.best?" · "+recent.best.reps+" powt.":""}</small><h2>{number(recent.points.at(-1).value)} {recent.best?"kg":"powt."}</h2></div><Plot mini values={recent.points.slice(-8).map(p=>p.value)}/><ChevronRight/></button>}
    {widgets.water!==false&&<button className="line panel" aria-label="Dodaj 0,2 litra" onClick={()=>onWater(.2)}><Droplets/><b className="grow">Woda · {number(water)} l</b><span>+ 200 ml</span></button>}
    <div className="between"><button className="link" onClick={onHistory}>Historia treningów</button><button className="link" onClick={onSettings}><Settings2/> Dostosuj</button></div>
    {setup}
  </div>;
}

export function RegularityDetails({ data, rewards, water, weekWater, onWater }) {
  const stats=dashboardMetrics(data.workouts,data.completedDays);
  const trend=rewards.weeklyRecord || rewards.latestProgress;
  return <>
    <section className="lite-stats"><h2>Trening i regularność</h2><dl>
      <div><dt>Treningi łącznie</dt><dd data-testid="training-count">{stats.trainingCount}</dd></div>
      <div><dt>Serie przez 7 dni</dt><dd>{stats.sets}</dd></div>
      <div><dt>Objętość przez 7 dni</dt><dd>{stats.loadedSets ? number(stats.volume)+" kg" : "—"}</dd></div>
      <div><dt>Passa</dt><dd>{stats.streak} dni</dd></div>
    </dl>
    <details><summary>Wykresy ostatnich 7 dni</summary>
      <h3>Treningi</h3><MiniChart values={rewards.days.some(day=>day.trainings) ? rewards.days.map(day=>day.trainings) : []} labels={rewards.days.map(day=>day.date)} name="Treningi w 7 dniach"/>
      <h3>Objętość</h3><MiniChart values={rewards.days.some(day=>day.loadedSets) ? rewards.days.map(day=>day.volume) : []} labels={rewards.days.map(day=>day.date)} name="Objętość w 7 dniach (kg)"/>
    </details>
    {trend && <p>{trend.name} · {number(trend.weight)} kg × {trend.reps}</p>}
    {rewards.trend.length>=2 && <MiniChart values={rewards.trend.slice(-7).map(row=>row.weight)} labels={rewards.trend.slice(-7).map(row=>dateKey(row.completedAt))} name="Trend ciężaru przy tych samych powtórzeniach" line/>}</section>
    <section className="lite-stats"><h2><Droplets size={19}/> Nawodnienie</h2><p>{number(water)} L · cel 2 L</p>
      <div className="p2-grid"><button type="button" aria-label="Odejmij 0,2 litra" onClick={()=>onWater(-.2)}>− 200 ml</button><button type="button" aria-label="Dodaj 0,2 litra" onClick={()=>onWater(.2)}>+ 200 ml</button></div>
      <div className="dashboard-water-week" aria-label="Nawodnienie w bieżącym tygodniu">{weekWater.map((value,i)=><span key={i}><small>{weekdays[i]}</small><b>{number(value)} L</b></span>)}</div>
    </section>
  </>;
}
