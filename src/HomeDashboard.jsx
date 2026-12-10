import { useMemo } from "react";
import { ArrowRight, CalendarDays, Droplets, Dumbbell, Flame, History, ListPlus, Plus, TrendingUp, Weight } from "lucide-react";
import { dashboardMetrics, dashboardPlan } from "./dashboard.js";
import { planName } from "./training.js";
import "./HomeDashboard.css";
import { premiumInsights } from "./motivation.js";
import { MiniChart } from "./MiniChart";
import { RewardsPanel } from "./RewardsPanel";
import { dateKey, trainingAttendance } from "./training.js";
import "./PremiumDashboard.css";

const format = value => value.toLocaleString("pl-PL", { maximumFractionDigits: 1 });
const weekdays = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
export function HomeDashboard({ plans, selectedPlanId, activeSession, workouts, completedDays, measurements = [], today, water, weekWater, onStart, onPlans, onHistory, onProgress, onBody, onWater, calendar, setup, nutrition, weeklyGoal = 3 }) {
  const metrics = useMemo(() => dashboardMetrics(workouts, completedDays), [workouts, completedDays, today]);
  const { plan, label } = dashboardPlan(plans, selectedPlanId, activeSession, today, workouts);
  const canStart = Boolean(activeSession || plan?.exercises.length);
  const rewards = useMemo(()=>premiumInsights(workouts,completedDays,measurements),[workouts,completedDays,measurements,today]);
  const progress = rewards.weeklyRecord || rewards.latestProgress;
  const days = new Set(metrics.week.map(day => day.date));
  const attendance = trainingAttendance(workouts, completedDays);
  const weekCount = workouts.filter(row => days.has(dateKey(row.completedAt))).length + attendance.manualDays.filter(day => days.has(day)).length;
  const measured = [...measurements].filter(row => row.date <= today && Number(row.weight) > 0).sort((a,b) => b.date.localeCompare(a.date))[0];
  const cards = [
    { title: "Treningi", hint: "łącznie", value: format(metrics.trainingCount), id: "training-count", Icon: CalendarDays, tone: "cyan", action: onHistory },
    { title: "Serie", hint: "ostatnie 7 dni", value: format(metrics.sets), id: "dashboard-set-count", Icon: ListPlus, tone: "magenta", action: onProgress },
    { title: "Objętość", hint: metrics.sets && !metrics.loadedSets ? "brak ciężaru · 7 dni" : metrics.loadedSets < metrics.sets ? "zapisany ciężar · 7 dni" : "ostatnie 7 dni", value: metrics.sets && !metrics.loadedSets ? "—" : `${format(metrics.volume)} kg`, id: "dashboard-volume", Icon: Weight, tone: "orange", action: onProgress },
    { title: "Passa", hint: "dni z rzędu", value: `${metrics.streak} ${metrics.streak === 1 ? "dzień" : "dni"}`, id: "dashboard-streak", Icon: Flame, tone: "red", action: onHistory },
  ];
  return <div className="home-dashboard">
    <section className="dashboard-welcome"><small>{new Date(`${today}T12:00:00`).toLocaleDateString("pl-PL",{weekday:"long",day:"numeric",month:"long"})}</small><h1>Twój dzień</h1></section>
    <section className="dashboard-plan" aria-label="Twój plan treningowy">
      <button type="button" className="dashboard-plan-link" onClick={onPlans}><span className="dashboard-plan-icon"><Dumbbell size={25} /></span><span><small>{label}</small><b>{plan ? planName(plan.name) : "Wybierz plan treningowy"}</b><span>{plan ? `${activeSession ? activeSession.exercises.length : plan.exercises.length} ćwiczeń${plan.duration ? ` · ${plan.duration} (plan)` : ""}` : "Utwórz plan w zakładce Plany"}</span></span><ArrowRight size={18} /></button>
      <button type="button" className={`primary-cta dashboard-start${activeSession ? " secondary-cta" : ""}`} aria-label={activeSession ? "Wznów rozpoczęty trening" : canStart ? "Rozpocznij trening" : plan ? "Uzupełnij plan" : "Utwórz plan"} onClick={() => canStart ? onStart(plan) : onPlans()}>{activeSession ? "Wznów trening" : canStart ? "Rozpocznij trening" : plan ? "Uzupełnij plan" : "Utwórz plan"}<ArrowRight size={19} /></button>
      {workouts[0] && <small className="dashboard-last">Ostatnia sesja {new Date(workouts[0].completedAt).toLocaleDateString("pl-PL")}</small>}
    </section>
    <section className="dashboard-week" aria-label="Bieżący tydzień"><div className="dashboard-section-heading"><h2>Twój tydzień</h2><strong>{weekCount} / {weeklyGoal}</strong></div><div className="dashboard-week-days">{metrics.week.map((day, i) => <div className={`dashboard-weekday${day.today ? " today" : ""}`} key={day.date} data-done={day.attended} data-manual={attendance.manualDays.includes(day.date)} aria-label={`${day.date}: ${attendance.manualDays.includes(day.date) ? "wpis ręczny" : day.attended ? "sesja z wynikami" : "brak treningu"}`}><small>{weekdays[i]}</small><span /><b>{Number(day.date.slice(-2))}</b></div>)}</div></section>
    {nutrition}
    <div className="p2-grid"><button className="p2-shortcut" type="button" onClick={onBody}>Masa ciała <b>{measured ? `${format(Number(measured.weight))} kg` : "—"}</b></button>
      <button className="p2-shortcut" type="button" onClick={onHistory}>Historia <b>{workouts.length} sesji</b></button></div>
    {setup}
    <section className="dashboard-metrics" aria-label="Statystyki treningowe">{cards.map(({ title, hint, value, id, Icon, tone, action }) => <article className="dashboard-metric" key={id}><button type="button" className="dashboard-metric-main" onClick={action} aria-label={`${title}: ${value}, ${hint}`}><span className={`dashboard-metric-icon ${tone}`}><Icon size={19} /></span><span><small>{title}</small><b data-testid={id}>{value}</b><span className="dashboard-metric-period">{hint}</span></span></button>{["training-count","dashboard-volume"].includes(id) && <><MiniChart values={rewards.days.some(d=>id==="training-count"?d.trainings:d.loadedSets)?rewards.days.map(d=>id==="training-count"?d.trainings:d.volume):[]} labels={rewards.days.map(d=>d.date)} name={id==="training-count"?"Treningi w 7 dniach":"Objętość w 7 dniach (kg)"}/><span className="dashboard-spark-caption">7 dni</span></>}</article>)}</section>
    <section className="dashboard-progress-card"><div><small>{rewards.weeklyRecord?"REKORD OSTATNICH 7 DNI":"OSTATNI TREND CIĘŻARU"}</small><h2>{progress?progress.name:"Twój kolejny punkt odniesienia"}</h2>{progress?<><b>{format(progress.weight)} kg × {progress.reps} <span>{progress.delta>0?"+":""}{format(progress.delta)} kg</span></b><p>Ta sama liczba powtórzeń · {new Date(progress.completedAt).toLocaleDateString("pl-PL")}</p></>:<p>Trend pojawi się po dwóch zapisach tego samego ćwiczenia z ciężarem i tą samą liczbą powtórzeń.</p>}</div>{rewards.trend.length>=2 && <MiniChart values={rewards.trend.slice(-7).map(p=>p.weight)} labels={rewards.trend.slice(-7).map(p=>new Date(p.completedAt).toLocaleDateString("pl-PL"))} name="Trend ciężaru przy tych samych powtórzeniach" line/>}<button type="button" className="progress-open" aria-label="Otwórz trend w Postępie" onClick={onProgress}><ArrowRight size={18}/></button></section>
    <nav className="dashboard-links" aria-label="Skróty pulpitu"><button type="button" onClick={onHistory}><History size={18} />Historia</button><button type="button" onClick={onPlans}><Dumbbell size={18} />Plany</button><button type="button" onClick={onProgress}><TrendingUp size={18} />Postęp</button></nav>
    <RewardsPanel rewards={rewards}/>
    <details className="dashboard-calendar"><summary>Pełny kalendarz treningów</summary>{calendar}</details>
    <details className="dashboard-water"><summary><Droplets size={19} /><span>Nawodnienie</span><b>{format(water)} L</b></summary><div className="dashboard-water-body"><p>Dzisiaj · cel 2 L</p><div className="dashboard-water-actions"><button type="button" aria-label="Odejmij 0,2 litra" onClick={() => onWater(-0.2)}>− 0,2 L</button><button type="button" aria-label="Dodaj 0,2 litra" onClick={() => onWater(0.2)}><Plus size={17} /> 0,2 L</button></div><div className="dashboard-water-week" aria-label="Nawodnienie w bieżącym tygodniu">{weekWater.map((value, i) => <span key={i}><small>{weekdays[i]}</small><b>{format(value)} L</b></span>)}</div></div></details>
  </div>;
}
