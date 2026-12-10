import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Activity, ArrowRight, CalendarDays, ChartNoAxesCombined, ChevronRight, ClipboardList, Dumbbell, House, Settings2, Utensils, Zap } from "lucide-react";
import { themes } from "../src/preferences.js";
import { createSession, dateKey, trainingAttendance } from "../src/training.js";
import { demoDay, fmt, library, manualDays, mealsFixture, measurementFixtures, planFixtures, workoutFixtures } from "./demo.js";
import { IconButton, RowLink, Segments, Sheet } from "./ui.jsx";
import { Training, ActiveWorkout } from "./training.jsx";
import { Food, Nutrition, Progress, Reports } from "./tracking.jsx";
import "./preview.css";

const navigation = [["today", "Dziś", House], ["training", "Trening", Dumbbell], ["food", "Jedzenie", Utensils],
  ["progress", "Progres", ChartNoAxesCombined], ["reports", "Raporty", ClipboardList]];
const variants = [{ id: "ice", name: "Ice Blue", accent: "#70B5FF" }, { id: "emerald", name: "Emerald", accent: "#4DDDB0" },
  { id: "lime-reference", name: "Electric Lime · propozycja", accent: "#CEFA38" }];
const palettes = [...variants, ...themes];
const photoSizes = [["large", "Duże"], ["compact", "Kompaktowe"], ["hidden", "Ukryte"]];
const weekDays = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
const initialTheme = palettes.some(item => item.id === new URLSearchParams(location.search).get("motyw"))
  ? new URLSearchParams(location.search).get("motyw") : "ice";

function App() {
  const [page, setPage] = useState("today");
  const [trainingTab, setTrainingTab] = useState("plans");
  const [progressTab, setProgressTab] = useState("strength");
  const [bodyTab, setBodyTab] = useState("measurements");
  const [plans, setPlans] = useState(planFixtures);
  const [workouts, setWorkouts] = useState(workoutFixtures);
  const [manual, setManual] = useState(manualDays);
  const [measurements, setMeasurements] = useState(measurementFixtures);
  const [meals, setMeals] = useState({ [demoDay]: mealsFixture });
  const [goals, setGoals] = useState({ kcal: 2450, b: 160, w: 280, t: 75 });
  const [theme, setTheme] = useState(initialTheme);
  const [session, setSession] = useState(null);
  const [photoSize, setPhotoSize] = useState("compact");
  const [settings, setSettings] = useState(false);
  const [sync, setSync] = useState(false);
  const [water, setWater] = useState(1.25);
  const [weeklyGoal, setWeeklyGoal] = useState(3);
  const [reportKind, setReportKind] = useState("day");
  const [mealEditor, setMealEditor] = useState(false);

  function navigate(next) {
    setPage(next);
    window.scrollTo(0, 0);
  }
  function openWorkout(plan) {
    if (!session) setSession(createSession(plan, library, workouts));
    navigate("active");
  }
  function openHistory() {
    setTrainingTab("history");
    navigate("training");
  }
  function openProgress(section, detail) {
    setProgressTab(section);
    if (detail) setBodyTab(detail);
    navigate("progress");
  }
  function openReport(kind) {
    setReportKind(kind);
    navigate("reports");
  }
  const plan = plans.find(item => !item.archived);
  const nextPlan = session?.plan || plan;
  const attendance = trainingAttendance(workouts, manual);
  const week = Array.from({ length: 7 }, (_, index) => `2026-12-${String(7 + index).padStart(2, "0")}`);
  const weeklyCount = workouts.filter(row => week.includes(dateKey(row.completedAt))).length + attendance.manualDays.filter(day => week.includes(day)).length;
  const weight = measurements.find(item => item.weight != null)?.weight;
  const accent = palettes.find(item => item.id === theme).accent;

  return <div className="demo-shell" style={{ "--accent": accent }}>
    {page !== "active" && <header className="topbar">
      <button className="brand" type="button" aria-label="Pakiernia, przejdź do Dziś" onClick={() => navigate("today")}>
        <span className="brand-mark" aria-hidden="true"><Zap size={18} fill="currentColor" /></span><span className="wordmark">PAKIERNIA<small>U MATIEGO</small></span>
      </button>
      <div className="row top-actions">
        <button type="button" className="sync-button" onClick={() => setSync(true)} aria-label="Tryb demonstracyjny i synchronizacja"><span />Demo lokalne</button>
        <IconButton icon={Settings2} label="Ustawienia" onClick={() => setSettings(true)} />
      </div>
    </header>}
    {page === "active" && session ? <ActiveWorkout session={session} setSession={setSession} workouts={workouts}
      photoSize={photoSize} setPhotoSize={setPhotoSize} onMinimize={() => navigate("today")}
      onFinish={result => {
        if (result) setWorkouts(current => [result, ...current]);
        setSession(null);
        if (result) openReport("workout"); else openHistory();
      }} />
    : <main id="content">
      {session && page !== "today" && <RowLink className="resume" onClick={() => navigate("active")}><span><b>Wznów trening</b><small>{session.plan.name} · ćwiczenie {session.index + 1} z {session.exercises.length}</small></span></RowLink>}
      {page === "today" && <>
        <div className="page-heading"><p className="eyebrow"><CalendarDays size={14} /> Czwartek, 10 grudnia</p><h1>Twój dzień</h1></div>
        <section className="panel hero">
          <div className="plan-tag"><Dumbbell size={17} /> {session ? "Trening w toku" : "Następny trening"}</div>
          <h2>{nextPlan?.name || "Dodaj swój plan"}</h2>
          {nextPlan && <p>{nextPlan.exercises.length} ćwiczenia <span className="separator" /> ok. {nextPlan.duration || "45 min"}</p>}
          <button type="button" className="primary full" onClick={() => nextPlan ? openWorkout(nextPlan) : navigate("training")}>
            {session ? "Wznów trening" : nextPlan ? "Rozpocznij trening" : "Zobacz plany"} <ArrowRight size={18} />
          </button>
          <div className="hero-foot"><small>Ostatni trening {workouts[0] ? new Date(workouts[0].completedAt).toLocaleDateString("pl-PL") : "—"}</small>
            <button type="button" className="text-button" onClick={() => { setTrainingTab("plans"); navigate("training"); }}>Moje plany <ChevronRight size={14} /></button></div>
        </section>
        <section className="panel week-panel">
          <header className="row"><h2>Twój tydzień</h2><strong className="accent">{weeklyCount} / {weeklyGoal}</strong></header>
          <div className="week-tiles">{week.map((day, index) => {
            const type = workouts.some(w => dateKey(w.completedAt) === day) ? "done" : attendance.manualDays.includes(day) ? "manual" : day === demoDay ? "today" : "";
            return <div key={day}><small>{weekDays[index]}</small><b className={type} title={type === "manual" ? "Wpis ręczny" : type === "done" ? "Sesja z wynikami" : day}>{Number(day.slice(-2))}</b></div>;
          })}</div>
        </section>
        <Nutrition meals={meals[demoDay] || []} goals={goals} action={<button type="button" className="small-button" onClick={() => { setMealEditor(true); navigate("food"); }}>+ Posiłek</button>} />
        <div className="grid-two quick">
          <RowLink onClick={() => openProgress("body", "measurements")}><span><small>Masa ciała</small><strong>{fmt(weight)} kg</strong></span></RowLink>
          <RowLink onClick={openHistory}><span><small>Historia</small><strong>{workouts.length} sesje</strong></span></RowLink>
        </div>
        <section className="panel"><div className="row"><span>Nawodnienie <b>{fmt(water)} l</b></span><button type="button" onClick={() => setWater(water + .25)}>+ 250 ml</button></div>
          <RowLink onClick={() => openProgress("regular")}><span>Regularność i osiągnięcia</span></RowLink></section>
      </>}
      {page === "training" && <Training tab={trainingTab} setTab={setTrainingTab} plans={plans} setPlans={setPlans}
        workouts={workouts} setWorkouts={setWorkouts} manual={manual} setManual={setManual} onStart={openWorkout} onReport={() => openReport("workout")} />}
      {page === "food" && <Food meals={meals} setMeals={setMeals} goals={goals} setGoals={setGoals} newMeal={mealEditor} setNewMeal={setMealEditor} />}
      {page === "progress" && <Progress tab={progressTab} setTab={setProgressTab} section={bodyTab} setSection={setBodyTab}
        measurements={measurements} setMeasurements={setMeasurements} workouts={workouts} attendance={attendance} weeklyCount={weeklyCount}
        weeklyGoal={weeklyGoal} water={water} onWater={() => setWater(water + .25)} />}
      {page === "reports" && <Reports kind={reportKind} onKind={setReportKind} workouts={workouts} meals={meals} measurements={measurements} />}
    </main>}
    {page !== "active" && <nav className="bottom" aria-label="Nawigacja główna">
      {navigation.map(([id, label, Icon]) => <button type="button" key={id} aria-current={page === id ? "page" : undefined} onClick={() => navigate(id)}>
        <Icon size={21} aria-hidden="true" /><span>{label}</span>
      </button>)}
    </nav>}
    {sync && <Sheet title="Tryb demonstracyjny" onClose={() => setSync(false)}><p>Podgląd korzysta z lokalnych danych przykładowych. Zmiany w demonstracji znikają po odświeżeniu.</p></Sheet>}
    {settings && <Sheet title="Ustawienia" onClose={() => setSettings(false)}>
      <h3>Propozycje akcentu</h3><div className="theme-grid">
        {variants.map(item => <button type="button" key={item.id} aria-pressed={item.id === theme} onClick={() => setTheme(item.id)}>
          <span style={{ backgroundColor: item.accent }} />{item.name}</button>)}
      </div>
      <h3>Obecne motywy</h3><div className="theme-grid">
        {themes.map(item => <button type="button" key={item.id} aria-pressed={item.id === theme} onClick={() => setTheme(item.id)}>
          <span style={{ backgroundColor: item.accent }} />{item.name}</button>)}
      </div>
      <h3>Zdjęcie w treningu</h3><Segments label="Rozmiar zdjęcia" options={photoSizes} value={photoSize} onChange={setPhotoSize} />
      <label className="field">Cel treningów w tygodniu<input type="number" min="1" max="7" value={weeklyGoal} onChange={event => setWeeklyGoal(Math.min(7, Math.max(1, Number(event.target.value))))} /></label>
      <p className="quiet"><Activity size={15} /> Podgląd motywu na wszystkich ekranach</p>
    </Sheet>}
  </div>;
}

createRoot(document.getElementById("root")).render(<App />);
