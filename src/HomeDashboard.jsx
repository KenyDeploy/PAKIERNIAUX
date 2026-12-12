import { Check, ChevronRight, CirclePlay, Play, Droplets, Dumbbell, Plus, Scale } from "lucide-react";
import { dashboardMetrics, dashboardPlan, scheduledToday } from "./dashboard.js";
import { dateKey, planName, trainingAttendance, weekDates } from "./training.js";
import { foodFormat, foodTotals } from "./nutrition.js";
import { MiniChart } from "./MiniChart.jsx";

const number = value => value.toLocaleString("pl-PL",{maximumFractionDigits:1});
const counted = (value,forms) => value+" "+forms[value===1 ? 0 : [2,3,4].includes(value%10) && ![12,13,14].includes(value%100) ? 1 : 2];
const weekdays = ["Pn","Wt","Śr","Cz","Pt","So","Nd"];
const dateLabel = day => new Date(day+"T12:00:00").toLocaleDateString("pl-PL",{weekday:"long",day:"numeric",month:"long"});
function summary(data, today) {
  const attendance = trainingAttendance(data.workouts,data.completedDays);
  const days = weekDates(new Date(today+"T12:00:00"));
  const count = data.workouts.filter(row => days.includes(dateKey(row.completedAt))).length + attendance.manualDays.filter(day => days.includes(day)).length;
  return {attendance,days,count};
}

export function HomeDashboard({ light, nickname, plans, selectedPlanId, activeSession, workouts, completedDays, measurements, today, water,
  onStart, onPlans, onHistory, onRegularity, onBody, onWater, setup, exercises, meals, nutritionGoals, onFood, onMeal, weeklyGoal = 3 }) {
  const {plan,label} = dashboardPlan(plans,selectedPlanId,activeSession,today,workouts);
  const entries = activeSession ? activeSession.exercises : (plan?.exercises || []).map(id => exercises.find(item => item.id === id)).filter(Boolean);
  const series = entries.reduce((sum,item) => sum + (Number(activeSession ? item.targetSets : plan.targets?.[item.id]?.sets ?? item.sets) || 0),0);
  const canStart = Boolean(activeSession || entries.length);
  const startLabel = activeSession ? "Wznów trening" : canStart ? "Rozpocznij trening" : plan ? "Uzupełnij plan" : "Utwórz plan";
  const {attendance,days,count} = summary({workouts,completedDays},today);
  const readings = measurements.filter(row=>row.date && row.date<=today && Number(row.weight)>0).sort((a,b)=>b.date.localeCompare(a.date));
  const measured=readings[0], previous=readings.find(row=>row.date!==measured?.date);
  const difference=previous ? Number(measured.weight)-Number(previous.weight) : null;
  const food=foodTotals(meals), goal=nutritionGoals?.kcal;
  const proteinGoal = nutritionGoals?.protein;
  const progress = (amount,target) => target>0 ? Math.min(100,(amount ?? 0)*100/target) + "%" : "0%";
  const name = typeof nickname === "string" ? nickname.trim().slice(0,24) : "";
  return <div className="home-dashboard lite-home">
    <header className="lite-intro"><p>{dateLabel(today)}</p><h1>{activeSession ? "Wróć do treningu" : light ? (name ? "Cześć, "+name+"!" : "Cześć!") : "Czas na trening."}</h1></header>
    <section className="lite-next" aria-label="Twój plan treningowy">
      <button type="button" className="lite-next-plan" onClick={onPlans}><span><small>{label}</small><b>{plan ? planName(plan.name) : "Twój plan treningowy"}</b>
      <span>{plan ? counted(entries.length,["ćwiczenie","ćwiczenia","ćwiczeń"])+" · "+counted(series,["seria","serie","serii"]) : "Zaplanuj pierwszy trening"}</span></span><i><Dumbbell size={54}/></i></button>
      <button className="primary-cta dashboard-start" type="button" aria-label={activeSession?"Wznów rozpoczęty trening":startLabel} onClick={() => canStart ? onStart(plan) : onPlans()}>
        {canStart ? light ? <Play fill="currentColor" size={20}/> : <CirclePlay size={21}/> : <Plus size={21}/>}<span>{startLabel}</span>
      </button>
    </section>
    <section className="lite-week">
      <button className="lite-section-link" type="button" onClick={onRegularity}><span>Twój tydzień</span><small>{count} z {weeklyGoal} treningów</small></button>
      <div className="lite-days">{days.map((day,index) => <div key={day} data-planned={day>=today && plans.some(item=>scheduledToday(item,new Date(day+"T12:00:00").getDay()))} data-today={day===today} data-attended={attendance.dates.includes(day)} aria-label={day+(attendance.dates.includes(day) ? " · trening" : "")}><small>{weekdays[index]}</small><b>{attendance.dates.includes(day) ? <Check size={17}/> : Number(day.slice(-2))}</b></div>)}</div>
    </section>
    <section className="lite-nutrition">
      <header><button type="button" className="lite-section-link" onClick={onFood} aria-label="Odżywianie">{light ? "Jedzenie" : "Odżywianie"}</button><button type="button" className="icon-button" aria-label="Dodaj posiłek" onClick={onMeal}><Plus size={21}/></button></header>
      {light ? <button className="energy-summary" type="button" onClick={onFood}>
        <span className="energy-rings" style={{"--calories":progress(food.kcal.value,goal),"--protein":progress(food.protein.value,proteinGoal)}}>
          <span><b>{foodFormat(food.kcal.value)}</b><small>{goal>0 ? "/ "+foodFormat(goal)+" kcal" : "kcal"}</small></span>
        </span>
        <span className="protein-summary">Białko
          <span><b>{foodFormat(food.protein.value)}</b>{proteinGoal>0 ? " / "+foodFormat(proteinGoal) : ""} g</span>
          {proteinGoal>0 && <progress aria-label="Realizacja celu białka" value={food.protein.value ?? 0} max={proteinGoal}/>}
          <small>{food.kcal.missing || food.protein.missing ? "Niepełny bilans" : goal>0 && food.kcal.value!=null ? (goal>=food.kcal.value?"Zostało ":"Ponad cel o ")+foodFormat(Math.abs(goal-food.kcal.value))+" kcal" : meals.length ? "Zobacz bilans" : "Dodaj pierwszy posiłek"}</small>
        </span>
      </button> : <>
      <button className="lite-energy" type="button" onClick={onFood}><b>{foodFormat(food.kcal.value)}</b><span>{goal>0 ? "/ "+foodFormat(goal)+" kcal" : "kcal"}</span></button>
      {goal>0 && <progress aria-label="Realizacja celu kalorii" value={food.kcal.value ?? 0} max={goal}/>}
      {food.kcal.missing>0 && <small className="muted">Niepełny bilans kalorii</small>}
      <div className="lite-macros">{[["protein","Białko"],["carbs","Węgle"],["fat","Tłuszcze"]].map(([key,title]) => <div key={key}><small>{title}</small><b>{foodFormat(food[key].value)}{food[key].value!=null?" g":""}</b>{food[key].missing>0 && <small>Niepełne</small>}</div>)}</div></>}
    </section>
    <section className="lite-health">
      <button type="button" onClick={onBody}><span><Scale size={19}/> Masa ciała</span><b>{measured ? number(Number(measured.weight))+" kg" : "—"}</b><small>{difference!=null ? (difference>0?"+":"")+number(difference)+" kg" : measured ? "Ostatni pomiar" : "Dodaj pomiar"}</small></button>
      <button type="button" onClick={()=>onWater(.2)} aria-label="Dodaj 0,2 litra"><span><Droplets size={19}/> Woda</span><b>{number(water)} L</b><small>+ 200 ml</small></button>
    </section>
    {setup}
    <button className="lite-history-link" type="button" onClick={onHistory}>Historia treningów <ChevronRight size={17}/></button>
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
