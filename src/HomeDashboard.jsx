import { useMemo } from "react";
import { ArrowRight, CalendarDays, ChevronRight, Clock3, Play, Scale, Utensils, Droplets, Dumbbell, Flame, History, ListPlus, Plus, TrendingUp, Weight } from "lucide-react";
import { dashboardMetrics, dashboardPlan } from "./dashboard.js";
import { planName } from "./training.js";
import "./HomeDashboard.css";
import { premiumInsights } from "./motivation.js";
import { MiniChart } from "./MiniChart";
import { RewardsPanel } from "./RewardsPanel";
import { durationLabel } from "./workoutHistory.js";
import { dateKey, trainingAttendance } from "./training.js";
import "./PremiumDashboard.css";
import { ExerciseThumb } from "./ExerciseThumb";
import { foodFormat, foodTotals } from "./nutrition.js";

const format = value => value.toLocaleString("pl-PL", { maximumFractionDigits: 1 });
const weekdays = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
export function HomeDashboard({ plans, selectedPlanId, activeSession, workouts, completedDays, measurements = [], today, water, weekWater, onStart, onPlans, onHistory, onRegularity, onProgress, onBody, onWater, calendar, setup, exercises, meals, nutritionGoals, onFood, weeklyGoal = 3 }) {
  const metrics = useMemo(() => dashboardMetrics(workouts, completedDays), [workouts, completedDays, today]);
  const { plan, label } = dashboardPlan(plans, selectedPlanId, activeSession, today, workouts);
  const canStart = Boolean(activeSession || plan?.exercises.length);
  const rewards = useMemo(()=>premiumInsights(workouts,completedDays,measurements),[workouts,completedDays,measurements,today]);
  const progress = rewards.weeklyRecord || rewards.latestProgress;
  const days = new Set(metrics.week.map(day => day.date));
  const attendance = trainingAttendance(workouts, completedDays);
  const weekCount = workouts.filter(row => days.has(dateKey(row.completedAt))).length + attendance.manualDays.filter(day => days.has(day)).length;
  const weighIns = measurements.filter(row => row.date && row.date <= today && Number(row.weight) > 0).sort((a,b) => b.date.localeCompare(a.date));
  const measured = weighIns[0], priorWeight = weighIns.find(row => row.date !== measured?.date);
  const weightDelta = priorWeight ? measured.weight - priorWeight.weight : null;
  const featured = activeSession?.exercises[activeSession.index] || exercises.find(row => row.id === plan?.exercises?.[0]);
  const food = foodTotals(meals);
  const latest = workouts[0];
  const cards = [
    { title: "Treningi", hint: "łącznie", value: format(metrics.trainingCount), id: "training-count", Icon: CalendarDays, tone: "cyan", action: onHistory },
    { title: "Serie", hint: "ostatnie 7 dni", value: format(metrics.sets), id: "dashboard-set-count", Icon: ListPlus, tone: "magenta", action: onProgress },
    { title: "Objętość", hint: metrics.sets && !metrics.loadedSets ? "brak ciężaru · 7 dni" : metrics.loadedSets < metrics.sets ? "zapisany ciężar · 7 dni" : "ostatnie 7 dni", value: metrics.sets && !metrics.loadedSets ? "—" : `${format(metrics.volume)} kg`, id: "dashboard-volume", Icon: Weight, tone: "orange", action: onProgress },
    { title: "Passa", hint: "dni z rzędu", value: `${metrics.streak} ${metrics.streak === 1 ? "dzień" : "dni"}`, id: "dashboard-streak", Icon: Flame, tone: "red", action: onHistory },
  ];
  return <div className="home-dashboard">
    <section className="today-intro"><h1>Dziś</h1><p>{new Date(today + "T12:00:00").toLocaleDateString("pl-PL",{weekday:"long",day:"numeric",month:"long"})}</p></section>
    <section className="dashboard-plan today-plan" aria-label="Twój plan treningowy">
      {featured && <div className="today-plan-art"><ExerciseThumb exercise={featured} decorative eager/></div>}
      <button type="button" className="today-plan-link" onClick={onPlans}>
        <small><CalendarDays size={15}/> {label}</small>
        <b>{plan ? planName(plan.name) : "Twój plan treningowy"}</b>
        {plan ? <span><Dumbbell size={16}/> {activeSession ? activeSession.exercises.length : plan.exercises.length} ćwiczeń {plan.duration && <><Clock3 size={15}/> szac. {plan.duration}</>}</span> : <span>Rozpisz ćwiczenia na kolejny trening.</span>}
      </button>
      <button type="button" className={"primary-cta dashboard-start" + (activeSession ? " secondary-cta" : "")} aria-label={activeSession ? "Wznów rozpoczęty trening" : canStart ? "Rozpocznij trening" : plan ? "Uzupełnij plan" : "Utwórz plan"} onClick={() => canStart ? onStart(plan) : onPlans()}>{canStart ? <Play size={17} fill="currentColor"/> : <Plus size={19}/>} {activeSession ? "Wznów trening" : canStart ? "Rozpocznij trening" : plan ? "Uzupełnij plan" : "Utwórz plan"}</button>
    </section>
    <button className="today-card today-week" type="button" onClick={onRegularity}>
      <span className="today-goal-ring" style={{"--goal": Math.min(1, weekCount / weeklyGoal) * 100 + "%"}} aria-hidden="true"/>
      <span><small>Cel tygodnia</small><b>{weekCount} / {weeklyGoal} treningi</b></span><ChevronRight size={19}/>
    </button>
    <button className="today-card today-food" type="button" onClick={onFood}>
      <span className="today-card-icon"><Utensils size={22}/></span>
      <span><small>Dzisiejsze jedzenie</small><b>{food.kcal.value == null ? "Dodaj posiłek" : foodFormat(food.kcal.value) + (nutritionGoals?.kcal ? " / " + foodFormat(nutritionGoals.kcal) : "") + " kcal"}</b></span><ChevronRight size={19}/>
      {meals.length > 0 && <span className="today-macros">{[["protein","B"],["fat","T"],["carbs","W"]].map(([key,label]) => <span key={key} aria-label={label + (food[key].missing ? " · dane niepełne" : "")}><i/>{label}: {foodFormat(food[key].value)}{food[key].value != null ? " g" : ""}</span>)}</span>}
    </button>
    <div className="today-pair">
      <button className="today-card" type="button" onClick={onBody}><span className="today-card-icon"><Scale size={19}/></span><span><small>Masa ciała</small><b>{measured ? format(Number(measured.weight)) + " kg" : "Dodaj pomiar"}</b>{weightDelta != null && <small className="today-weight-delta">{weightDelta > 0 ? "+" : ""}{format(weightDelta)} kg</small>}{measured && <small>{new Date(measured.date + "T12:00:00").toLocaleDateString("pl-PL")}</small>}</span><ChevronRight size={16}/></button>
      <button className="today-card" type="button" onClick={onHistory}><span className="today-card-icon"><Dumbbell size={19}/></span><span><small>Ostatni trening</small><b>{latest ? planName(latest.plan?.name) || "Trening" : "Brak sesji"}</b>{latest && <small>{new Date(latest.completedAt).toLocaleDateString("pl-PL",{weekday:"short",day:"2-digit",month:"2-digit"})} · {durationLabel(latest)}</small>}</span><ChevronRight size={16}/></button>
    </div>
    <details className="dashboard-week" aria-label="Bieżący tydzień"><summary>Twój tydzień</summary><div className="dashboard-week-days">{metrics.week.map((day, i) => <div className={"dashboard-weekday" + (day.today ? " today" : "")} key={day.date} data-done={day.attended} data-manual={attendance.manualDays.includes(day.date)} aria-label={day.date + ": " + (attendance.manualDays.includes(day.date) ? "wpis ręczny" : day.attended ? "sesja z wynikami" : "brak treningu")}><small>{weekdays[i]}</small><span/><b>{Number(day.date.slice(-2))}</b></div>)}</div></details>
    {setup}
    <details className="dashboard-secondary"><summary>Statystyki i skróty</summary>
    <section className="dashboard-metrics" aria-label="Statystyki treningowe">{cards.map(({ title, hint, value, id, Icon, tone, action }) => <article className="dashboard-metric" key={id}><button type="button" className="dashboard-metric-main" onClick={action} aria-label={`${title}: ${value}, ${hint}`}><span className={`dashboard-metric-icon ${tone}`}><Icon size={19} /></span><span><small>{title}</small><b data-testid={id}>{value}</b><span className="dashboard-metric-period">{hint}</span></span></button>{["training-count","dashboard-volume"].includes(id) && <><MiniChart values={rewards.days.some(d=>id==="training-count"?d.trainings:d.loadedSets)?rewards.days.map(d=>id==="training-count"?d.trainings:d.volume):[]} labels={rewards.days.map(d=>d.date)} name={id==="training-count"?"Treningi w 7 dniach":"Objętość w 7 dniach (kg)"}/><span className="dashboard-spark-caption">7 dni</span></>}</article>)}</section>
    <section className="dashboard-progress-card"><div><small>{rewards.weeklyRecord?"REKORD OSTATNICH 7 DNI":"OSTATNI TREND CIĘŻARU"}</small><h2>{progress?progress.name:"Twój kolejny punkt odniesienia"}</h2>{progress?<><b>{format(progress.weight)} kg × {progress.reps} <span>{progress.delta>0?"+":""}{format(progress.delta)} kg</span></b><p>Ta sama liczba powtórzeń · {new Date(progress.completedAt).toLocaleDateString("pl-PL")}</p></>:<p>Trend pojawi się po dwóch zapisach tego samego ćwiczenia z ciężarem i tą samą liczbą powtórzeń.</p>}</div>{rewards.trend.length>=2 && <MiniChart values={rewards.trend.slice(-7).map(p=>p.weight)} labels={rewards.trend.slice(-7).map(p=>new Date(p.completedAt).toLocaleDateString("pl-PL"))} name="Trend ciężaru przy tych samych powtórzeniach" line/>}<button type="button" className="progress-open" aria-label="Otwórz trend w Postępie" onClick={onProgress}><ArrowRight size={18}/></button></section>
    <nav className="dashboard-links" aria-label="Skróty pulpitu"><button type="button" onClick={onHistory}><History size={18} />Historia</button><button type="button" onClick={onPlans}><Dumbbell size={18} />Plany</button><button type="button" onClick={onProgress}><TrendingUp size={18} />Postęp</button></nav>
    </details>
    <RewardsPanel rewards={rewards}/>
    <details className="dashboard-calendar"><summary>Pełny kalendarz treningów</summary>{calendar}</details>
    <details className="dashboard-water"><summary><Droplets size={19} /><span>Nawodnienie</span><b>{format(water)} L</b></summary><div className="dashboard-water-body"><p>Dzisiaj · cel 2 L</p><div className="dashboard-water-actions"><button type="button" aria-label="Odejmij 0,2 litra" onClick={() => onWater(-0.2)}>− 0,2 L</button><button type="button" aria-label="Dodaj 0,2 litra" onClick={() => onWater(0.2)}><Plus size={17} /> 0,2 L</button></div><div className="dashboard-water-week" aria-label="Nawodnienie w bieżącym tygodniu">{weekWater.map((value, i) => <span key={i}><small>{weekdays[i]}</small><b>{format(value)} L</b></span>)}</div></div></details>
  </div>;
}
