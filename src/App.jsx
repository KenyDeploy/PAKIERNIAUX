import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarDays,
  ChevronRight,
  Check,
  Clock3,
  Dumbbell,
  Flame,
  History,
  LayoutDashboard,
  ListPlus,
  Plus,
  Search,
  Square,
  Settings2,
  Target,
  Trophy,
  TrendingDown,
  TrendingUp,
  X,
  Zap,
  Medal,
  Ruler,
  Weight,
  Pause,
  RotateCcw,
  SkipForward,
  Pencil,
  Trash2,
  Maximize2,
  Utensils,
  ClipboardList,
  Star,
  StickyNote,
  Ellipsis,
} from "lucide-react";
import "./styles.css";
import { recordedWeights } from "./dashboard.js";
import { exerciseChartPoints, workoutVolumePoints } from "./chartData.js";
import { SettingsPage } from "./SettingsPage";
import { themeTokens } from "./preferences.js";
import "./theme.css";
import { MeasurementsPage } from "./MeasurementsPage";
import { BodySetupWizard } from "./BodySetupWizard";
import { deferBodySetup } from "./bodySetup.js";
import { HomeDashboard } from "./HomeDashboard";
import { RewardsPanel } from "./RewardsPanel";
import { premiumInsights } from "./motivation.js";
import "./PremiumCatalog.css";
import { PlanEditor } from "./PlanEditor";
import { newPlanDraft } from "./formDrafts.js";
import { ActiveSetEditor } from "./ActiveSetEditor";
import { confirmSeries } from "./activeSeries.js";
import { confirmationRow, navigateSession, seriesResultLabel, sessionProgress, sessionTotals } from "./workoutSession.js";
import { WorkoutHistory } from "./WorkoutHistory.jsx";
import { SectionNav } from "./SectionNav.jsx";
import { ExerciseThumb } from "./ExerciseThumb.jsx";
import { WorkoutNotes } from "./WorkoutNotes.jsx";
import { PlanImport } from "./PlanImport.jsx";
import { usePhotoRemovalQueue } from "./ProgressPhotos.jsx";
import { FoodPage, NutritionSummary } from "./FoodPage.jsx";
import { ReportsPage } from "./ReportsPage.jsx";
import "./Pakiernia2.css";
import { MAX_WORKOUT_SECONDS, withHistory } from "./workoutHistory.js";
import "./WorkoutHistory.css";
import { supabase } from "./supabase";
import { catalog, starterExercises } from "./catalog";
import { useTrainingData } from "./useTrainingData";
import { dateKey, number, volume, createSession, completeSession, validSet, trainingAttendance, planName, weekDates } from "./training";
import { ExerciseVisual, TrendChart } from "./Visuals";
import { DialogSheet } from "./DialogSheet";
import { exerciseHistory, historySetLabel } from "./exerciseHistory.js";
import { ExerciseHistorySheet, seriesLabel } from "./ExerciseHistorySheet";
import { SessionExerciseMenu } from "./SessionExerciseMenu";
import { SessionExerciseEditor } from "./SessionExerciseEditor";
import { CompactRest } from "./CompactRest";
import { WorkoutNavigation } from "./WorkoutNavigation";
import "./PremiumWorkout.css";
import "./UXRefinement.css";
import { WorkoutTimerSheet } from "./WorkoutTimerSheet";
import { ExercisePhotoViewer } from "./ExercisePhotoViewer";
import { workoutElapsedSeconds, restRemainingSeconds, pauseWorkoutClock, resumeWorkoutClock, startSessionRest, pauseSessionRest, resumeSessionRest, extendSessionRest, skipSessionRest, idleWorkoutSince, reviewWorkoutClock } from "./trainingClock.js";
import { addSessionExercise, replaceSessionExercise, skipSessionExercise, removeSessionExercise, editSessionTargets, addSessionSet, confirmedSessionSetCount, discardStartedSession } from "./sessionActions.js";
import { ExercisePhotoField } from "./ExercisePhotoField";

const initialPlans = [
  {
    id: 1,
      name: "Góra ciała — siła",
    days: "Pon · Czw",
    duration: "45 min",
    exercises: [1, 2, 4, 5],
    color: "lime",
  },
  {
    id: 2,
      name: "Dół ciała — siła",
    days: "Wt · Pt",
    duration: "50 min",
    exercises: [3, 6],
    color: "orange",
  },
];
const defaultData = { plans: initialPlans, exercises: [...starterExercises, ...catalog], measurements: [], workouts: [], completedDays: [], waterByDate: {},
  mealEntries: [], mealFavourites: [], progressPhotos: [], activeSession: null };
const trainingTabs = [["plans", "Moje plany"], ["exercises", "Ćwiczenia"], ["history", "Historia"]];
const progressTabs = [["stats", "Siła"], ["body", "Sylwetka"], ["regularity", "Regularność"]];
const displayNumber = value => Number(value || 0).toLocaleString("pl-PL", { maximumFractionDigits: 1 });
const displayDate = value => value && /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T12:00:00`).toLocaleDateString("pl-PL") : typeof value === "number" ? new Date(value).toLocaleDateString("pl-PL") : value || "—";
function IconButton({ children, label, onClick }) {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function ProgressRing({ value }) {
  return (
    <div
      className="progress-ring"
      style={{ "--progress": `${value * 3.6}deg` }}
    >
      <strong>{value}%</strong>
      <span>cel dnia</span>
    </div>
  );
}
function formatDuration(totalSeconds) {
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}
export default function App() {
  const [tab, setTabState] = useState("home");
  const [quickMeal, setQuickMeal] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [navigationRequest, setNavigationRequest] = useState(0);
  const setTab = next => {
    setTabState(next);
    setNavigationRequest(request => request + 1);
  };
  useLayoutEffect(() => {
    // Main screens scroll the document. Workout owns an internal scroller and
    // restores the persisted exercise/series in ActiveSetEditor on entry.
    if (tab === "workout") return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.querySelector("main.content")?.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [tab, navigationRequest]);
  const [bodySetupOpen, setBodySetupOpen] = useState(false);
  const [bodySetupError, setBodySetupError] = useState("");
  const [themePreview, setThemePreview] = useState(null);
  const { data, update, updateData, authUser, authLoading, cloudHydrated, syncStatus, syncConflict, resolveConflict, conflictBackup, retrySync, signOut } = useTrainingData(defaultData);
  usePhotoRemovalQueue(authUser?.id,cloudHydrated ? data.progressPhotoDeletes : null,updateData);
  useEffect(() => { setBodySetupOpen(false); setBodySetupError(""); }, [authUser?.id]);
  useEffect(() => { setThemePreview(null); }, [tab, authUser?.id]);
  const { plans, exercises, measurements, workouts, completedDays, waterByDate, activeSession } = data;
  const setExercises = value => update("exercises", value);
  
  useEffect(() => {
    setTab("home"); setModal(null); setWorkoutPanel(null); setSkipOffer(null); setPlanEditor(null); setExerciseEditor(null);
    setPlanOptions(null); setImportOpen(false); setDetailPhoto(null); setSelectedReport(null); setQuickMeal(false);
    setSelectedPlanId(null); setSummary(null); setNotice(""); setNewExercise({ name: "", category: "Klatka", equipment: "Hantle" }); setExerciseError("");
  }, [authUser?.id]);
  const [notice, setNotice] = useState("");
  const [summary, setSummary] = useState(null);
  const [statsExercise, setStatsExercise] = useState("");
  const [statsRange, setStatsRange] = useState(30);
  const [statsMetric, setStatsMetric] = useState("weight");
  const [statsReps, setStatsReps] = useState("");
  const [today, setToday] = useState(dateKey());
  useEffect(() => { const timer = setInterval(() => setToday(dateKey()), 30000); return () => clearInterval(timer); }, []);
  const water = waterByDate[today] || 0;
  const weekWater = weekDates().map(day => waterByDate[day] || 0);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ email: "", password: "" });
  const [authError, setAuthError] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const activePlan = activeSession?.plan || plans.find(p => !p.archived && p.id === selectedPlanId) || plans.find(p => !p.archived) || { name: "Utwórz plan", exercises: [] };
  const setActivePlan = plan => setSelectedPlanId(plan.id);
  const [exerciseEditor, setExerciseEditor] = useState(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Wszystkie");
  const [equipment, setEquipment] = useState("Wszystkie");
  const [compactCatalog, setCompactCatalog] = useState(false);
  const [scope, setScope] = useState("all");
  const [archived, setArchived] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [planOptions, setPlanOptions] = useState(null);
  const [detailPhoto, setDetailPhoto] = useState(null);
  const [modal, setModal] = useState(null);
  const [workoutPanel, setWorkoutPanel] = useState(null);
  const [skipOffer, setSkipOffer] = useState(null);
  const [finishError, setFinishError] = useState("");
  const [reviewMinutes, setReviewMinutes] = useState("");
  const [discardSessionId, setDiscardSessionId] = useState(null);
  const [exerciseError, setExerciseError] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const openFinishReview = () => { setFinishError(""); setModal("finish"); };
  const discardWorkout = (confirmed = false, expectedId = activeSession?.id) => {
    try {
      if (!updateData(current => discardStartedSession(current, expectedId, confirmed))) {
        setFinishError("Nie udało się zapisać zmiany. Spróbuj ponownie."); return;
      }
      setModal(null); setTab("home"); setNotice("Trening odrzucony bez zapisu.");
    } catch (cause) { setFinishError(cause.message); }
  };
  const openExerciseEditor = exercise => { setExerciseError(""); setModal(null); setExerciseEditor({ ...exercise }); };
  const [newExercise, setNewExercise] = useState({
    name: "",
    category: "Klatka",
    equipment: "Hantle",
  });
  const activeExerciseIndex = activeSession?.index || 0;
  const setActiveExerciseIndex = value => {
    try {return updateData(current=>{
      if(!current.activeSession || current.activeSession.id!==activeSession?.id)throw new Error("Sesja zmieniła się. Otwórz ją ponownie.");
      return {...current,activeSession:{...navigateSession(current.activeSession,value), lastActivityAt: Date.now()}};
    });}catch(cause){setNotice(cause.message);return false;}
  };
  const [clockNow, setClockNow] = useState(Date.now);
  const restSeconds = restRemainingSeconds(activeSession, clockNow);
  const elapsedWorkoutSeconds = workoutElapsedSeconds(activeSession, clockNow);
  const idleSince = idleWorkoutSince(activeSession,clockNow);
  useEffect(() => {
    if (tab === "workout" && idleSince != null && !modal && !workoutPanel) {
      setReviewMinutes(""); setFinishError(""); setModal("recover-time");
    }
  },[tab,idleSince,modal,workoutPanel]);
  const [planEditor, setPlanEditor] = useState(null);
  const availablePlans = plans.filter(plan => !plan.archived);
  const recentExercises = new Set(workouts.slice(0, 5).flatMap(workout => workout.exercises.map(item => item.id)));
  const favourite = id => Boolean(data.exerciseFavourites?.[id]);
  function toggleFavourite(id) {
    updateData(current => ({ ...current, exerciseFavourites: { ...current.exerciseFavourites, [id]: !current.exerciseFavourites?.[id] } }));
  }
  const filteredExercises = useMemo(
    () =>
      exercises.filter(
        (exercise) =>
          `${exercise.name} ${exercise.category} ${exercise.equipment}`
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (category === "Wszystkie" || exercise.category === category) &&
          (equipment === "Wszystkie" || exercise.equipment === equipment) &&
          (scope === "all" || (scope === "favourites" ? favourite(exercise.id) : recentExercises.has(exercise.id))),
      ),
    [exercises, query, category, equipment, scope, data.exerciseFavourites, workouts],
  );
  const openWorkout = (plan = activePlan) => {
    if (activeSession) {
      setTab("workout");
      if (idleWorkoutSince(activeSession) != null) { setReviewMinutes(""); setFinishError(""); setModal("recover-time"); }
      return;
    }
    const session = createSession(plan, exercises, workouts);
    if (!session) { setNotice("Dodaj ćwiczenia do planu przed rozpoczęciem."); setTab("plans"); return; }
    if (!updateData(current => ({ ...current, activeSession: current.activeSession || session }))) return;
    setClockNow(Date.now()); setSummary(null); setSkipOffer(null); setNotice(""); setTab("workout");
  };
  const currentExercise = activeSession?.exercises[activeExerciseIndex];
  const currentSetGoal = currentExercise?.targetSets ?? activeSession?.plan.targets?.[currentExercise?.id]?.sets ?? exercises.find(e => e.id === currentExercise?.id)?.sets;
  const historyExerciseId = currentExercise?.id;
  const exerciseSessions = useMemo(() => historyExerciseId == null ? [] : exerciseHistory(workouts, historyExerciseId), [workouts, historyExerciseId]);
  const previousExercise = exerciseSessions[0];
  const changeSession = transform => {
    try {
      return updateData(current => {
        if (!current.activeSession || current.activeSession.id !== activeSession?.id || current.activeSession.exercises[activeExerciseIndex]?.id !== currentExercise?.id) throw new Error("Sesja zmieniła się. Otwórz ponownie opcje ćwiczenia.");
        return { ...current, activeSession: { ...transform(current.activeSession), lastActivityAt: Date.now() } };
      });
    } catch (cause) { setNotice(cause.message); return false; }
  };
  const changeRest = action => {
    const now = Date.now();
    const saved = changeSession(session => action === "pause" ? pauseSessionRest(session, now) : action === "resume" ? resumeSessionRest(session, now) : action === "extend" ? extendSessionRest(session, 15, now) : skipSessionRest(session));
    if (saved) setClockNow(now);
    return saved;
  };
  const setExerciseSkipped = skipped => {
    if (changeSession(session => skipSessionExercise(session, activeExerciseIndex, skipped))) {
      setWorkoutPanel(null); setSkipOffer(skipped ? currentExercise.id : null);
    }
  };
  const undoSkipped = () => {
    const index = activeSession.exercises.findIndex(exercise => exercise.id === skipOffer);
    if (index >= 0 && changeSession(session => ({ ...skipSessionExercise(session, index, false), index }))) setSkipOffer(null);
  };
  const startQuickRest = () => {
    const now = Date.now();
    const saved = changeSession(session => startSessionRest(session, session.manualRestSeconds ?? (currentExercise.rest > 0 ? currentExercise.rest : 90), currentExercise.name, now));
    if (saved) setClockNow(now);
    return saved;
  };
  const toggleSet = index => {
    if (currentExercise.skipped) return false;
    const now = Date.now();
    const saved = changeSession(session => {
      const exercise = session.exercises[activeExerciseIndex], row = exercise.sets[index];
      if (exercise.skipped) return session;
      const prepared = confirmationRow(exercise,row);
      if (!row.completed && !validSet(prepared)) throw new Error("Sprawdź obciążenie i liczbę powtórzeń.");
      const next = { ...session, exercises: session.exercises.map((e, i) => i === activeExerciseIndex ? confirmSeries({...e,sets:e.sets.map((set,i)=>i===index?prepared:set)}, index) : e) };
      return row.completed ? next : startSessionRest(next, exercise.rest ?? 90, exercise.name, now);
    });
    if (saved) { setClockNow(now); setNotice(""); }
    return saved;
  };
  const addSet = () => changeSession(session => addSessionSet(session, activeExerciseIndex, previousExercise?.sets || []));
  useEffect(() => {
    if (!activeSession || tab !== "workout") return;
    const tick = () => setClockNow(Date.now());
    tick();
    const timer = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [activeSession?.id, tab]);
  const addExercise = (event) => {
    event.preventDefault();
    if (photoBusy) return;
    if (!newExercise.name.trim()) { setExerciseError("Podaj nazwę ćwiczenia."); return; }
    const saved = updateData(current => ({ ...current, exercises: [...current.exercises,
      { ...newExercise, name: newExercise.name.trim(), id: Date.now(), sets: 3, reps: 10, rest: 90, color: "lime" }] }));
    if (!saved) { setExerciseError("Nie udało się zapisać. Zwolnij miejsce na urządzeniu lub usuń zdjęcie i spróbuj ponownie."); return; }
    setNewExercise({ name: "", category: "Klatka", equipment: "Hantle" });
    setModal(null);
  };
  const submitAuth = async (event) => {
    event.preventDefault();
    setAuthError("");
    const result = authMode === "login" ? await supabase.auth.signInWithPassword(authForm) : await supabase.auth.signUp(authForm);
    if (result.error) setAuthError(result.error.message);
    else if (authMode === "signup" && !result.data.session) setAuthError("Sprawdź email, aby potwierdzić konto.");
  };
  const addPlan = () => setPlanEditor(newPlanDraft(plans, exercises));
  const saveRest = (event, exerciseId) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const seconds = Number(form.get("rest")), weightStep = Number(form.get("weightStep"));
    const planId = form.get("attachPlan");
    const saved = updateData(current => ({
      ...current, exerciseNotes: { ...current.exerciseNotes, [exerciseId]: String(form.get("note") || "").trim() },
      exercises: current.exercises.map(exercise => exercise.id === exerciseId ? { ...exercise, rest: seconds, weightStep } : exercise),
      plans: planId ? current.plans.map(plan => String(plan.id) === planId && !plan.archived && !plan.exercises.includes(exerciseId)
        ? { ...plan, exercises:[...plan.exercises,exerciseId] } : plan) : current.plans,
    }));
    if (saved) setModal(null);
  };
  const saveExercise = (event) => {
    event.preventDefault();
    if (photoBusy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    if (!name) { setExerciseError("Podaj nazwę ćwiczenia."); return; }
    const updated = { ...exerciseEditor, name, category: form.get("category"), equipment: form.get("equipment") };
    const saved = updateData(current => ({ ...current, exercises: current.exercises.map(exercise => exercise.id === updated.id ? updated : exercise) }));
    if (!saved) { setExerciseError("Nie udało się zapisać. Zwolnij miejsce na urządzeniu lub usuń zdjęcie i spróbuj ponownie."); return; }
    setExerciseEditor(null);
  };
  const toggleTrainingDay = day => {
    const key = dateKey(new Date(new Date().getFullYear(), new Date().getMonth(), day));
    if (workouts.some(w => dateKey(w.completedAt) === key)) {
      setNotice("Ten dzień zawiera zapisany trening z seriami. Zmiana kalendarza nie usuwa historii treningów."); return;
    }
    updateData(current => withHistory(current, current.workouts, current.manualCompletedDays.includes(key)
      ? current.manualCompletedDays.filter(item => item !== key) : [...current.manualCompletedDays, key]));
  };
  const finishWorkout = () => {
    const session = activeSession;
    const result = session && completeSession(session);
    if (!result) { setNotice("Zatwierdź przynajmniej jedną serię przed zakończeniem."); return; }
    if (result.durationSeconds > MAX_WORKOUT_SECONDS) result.durationStatus = "review";
    const saved = updateData(current => current.activeSession?.id !== result.id ? current : ({
      ...withHistory(current, current.workouts.some(w => w.id === result.id) ? current.workouts : [result, ...current.workouts]),
      activeSession: null }));
    if (!saved) { setFinishError("Nie udało się zapisać. Trening pozostaje otwarty — zwolnij miejsce i spróbuj ponownie."); return; }
    setModal(null); setSummary(result); setTab("history"); setNotice("");
  };
  const deleteExercise = (exerciseId) => {
    const saved = updateData(current => ({ ...current,
      exercises: current.exercises.filter(exercise => exercise.id !== exerciseId),
      plans: current.plans.map(plan => ({ ...plan, exercises: plan.exercises.filter(id => id !== exerciseId) })) }));
    if (saved) setExerciseEditor(null);
    else setExerciseError("Nie udało się zapisać zmiany. Spróbuj ponownie.");
  };
  const nav = [
    { id: "home", label: "Dziś", icon: LayoutDashboard, active: tab === "home" },
    { id: "plans", label: "Trening", icon: Dumbbell, active: trainingTabs.some(([id]) => id === tab) },
    { id: "food", label: "Jedzenie", icon: Utensils, active: tab === "food" },
    { id: "stats", label: "Progres", icon: BarChart3, active: progressTabs.some(([id]) => id === tab) },
    { id: "reports", label: "Raporty", icon: ClipboardList, active: tab === "reports" },
  ];
  const calendarNow = new Date();
  const calendarMonthName = calendarNow.toLocaleDateString("pl-PL", { month: "long", year: "numeric" });
  const calendarLeadingDays = (new Date(calendarNow.getFullYear(), calendarNow.getMonth(), 1).getDay() + 6) % 7;
  const calendarDays = [...Array(calendarLeadingDays).fill(null), ...Array.from({ length: new Date(calendarNow.getFullYear(), calendarNow.getMonth() + 1, 0).getDate() }, (_, i) => i + 1)];
  const calendarKey = day => dateKey(new Date(calendarNow.getFullYear(), calendarNow.getMonth(), day));
  const { dates: trainingDates } = trainingAttendance(workouts, completedDays);
  const openTrainingReport = id => { setSelectedReport(id); setTab("reports"); };
  const calendarView = <section className="card workout-calendar">
    <div className="card-head"><div><small>Kalendarz treningów</small><h2>{calendarMonthName}</h2></div><CalendarDays size={20} /></div>
    <div className="calendar-week-labels">{["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"].map(day => <span key={day}>{day}</span>)}</div>
    <div className="calendar-month-grid">{calendarDays.map((day,index) => day === null ? <span className="calendar-day-empty" key={`empty-${index}`} /> :
      <button type="button" aria-label={`Trening ${calendarKey(day)}`} aria-pressed={trainingDates.includes(calendarKey(day))}
        className={trainingDates.includes(calendarKey(day)) ? "calendar-day done" : "calendar-day"} key={day} onClick={() => toggleTrainingDay(day)}>
        <b>{day}</b>{trainingDates.includes(calendarKey(day)) && <Check size={12} />}</button>)}</div>
    <div className="calendar-caption"><strong>{trainingDates.filter(date => date.slice(0,7) === today.slice(0,7)).length} dni w miesiącu</strong></div>
  </section>;
  const totals = sessionTotals(activeSession);
  const workoutProgress = sessionProgress(activeSession);
  const completedSetCount = totals.sets;
  const filledSetCount = totals.sets + totals.drafts;
  const last7 = workouts.filter(w => w.completedAt >= Date.now() - 7 * 86400000);
  const prior7 = workouts.filter(w => w.completedAt >= Date.now() - 14 * 86400000 && w.completedAt < Date.now() - 7 * 86400000);
  const last7Volume = last7.reduce((sum, w) => sum + w.volume, 0);
  const priorVolume = prior7.reduce((sum, w) => sum + w.volume, 0);
  const weekChange = priorVolume > 0 ? `${displayNumber((last7Volume / priorVolume - 1) * 100)}% vs poprzednie 7 dni` : "Brak poprzedniego okresu do porównania";
  const records = useMemo(() => [...new Map(workouts.flatMap(w => w.exercises.filter(e => recordedWeights(e).length)
    .map(e => [e.id, { id:e.id,name:e.name }]))).values()].map(e => ({ ...e, weight:Math.max(...workouts.flatMap(w => w.exercises.filter(x => x.id === e.id).flatMap(recordedWeights))) })),[workouts]);
  const chartExercises = useMemo(() => [...new Map([...exercises,...workouts.flatMap(workout => workout.exercises)]
    .map(exercise => [exercise.id,exercise])).values()], [exercises,workouts]);
  const chartExercise = chartExercises.find(item => String(item.id) === (statsExercise || String(records[0]?.id || ""))) || chartExercises[0];
  const chartExerciseId = String(chartExercise?.id ?? "");
  const chartSessions = useMemo(() => exerciseHistory(workouts,chartExercise?.id),[workouts,chartExercise?.id]);
  const repsOptions = [...new Set(chartSessions.flatMap(row => row.sets.map(set => set.reps)))].sort((a,b) => a-b);
  const repsForWeight = Number(statsReps) || chartSessions[0]?.sets.find(row => row.weight != null)?.reps || null;
  const supports1RM = ["Sztanga","Hantle","Suwnica Smitha"].includes(chartExercise?.equipment);
  const metric = statsMetric === "1rm" && !supports1RM ? "weight" : statsMetric;
  const strengthPoints = exerciseChartPoints(chartSessions,metric,repsForWeight)
    .filter(p=>p.time<=Date.now() && (statsRange===3650 || p.time>=Date.now()-statsRange*86400000));
  const changeWater = amount => update("waterByDate", current => ({ ...current, [today]: Math.max(0, Number(((current[today] || 0) + amount).toFixed(1))) }));
  if (supabase && authLoading) return <div className="auth-screen"><div className="auth-card"><span className="brand-mark"><Zap size={20} fill="currentColor" /></span><h1>Ładowanie profilu</h1><p>Sprawdzam Twoje dane treningowe.</p></div></div>;
  if (supabase && !authUser) return <div className="auth-screen"><form className="auth-card" onSubmit={submitAuth}><span className="brand-mark"><Zap size={20} fill="currentColor" /></span><span className="eyebrow">PAKIERNIA U MATIEGO</span><h1>{authMode === "login" ? "Wróć do swojego progresu" : "Załóż konto"}</h1><p>{authMode === "login" ? "Zaloguj się, aby mieć swoje plany, wyniki i odznaki na każdym urządzeniu." : "Twoje treningi i pomiary będą prywatne i zsynchronizowane."}</p><label>Email<input type="email" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} required /></label><label>Hasło<input type="password" minLength={6} value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} required /></label>{authError && <div className="auth-error">{authError}</div>}<button className="primary-cta" type="submit">{authMode === "login" ? "Zaloguj się" : "Utwórz konto"}</button><button className="auth-switch" type="button" onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setAuthError(""); }}>{authMode === "login" ? "Nie mam jeszcze konta" : "Mam już konto"}</button></form></div>;

  return (
    <div style={themeTokens(themePreview || data.preferences?.theme)} className={`app-shell pakiernia2${tab === "workout" ? " is-workout" : tab === "home" ? " is-home" : tab === "exercises" ? " is-catalog" : ""}`}>
      <header className="topbar">
        <button className="brand" onClick={() => setTab("home")}>
          <span className="brand-mark">
            <Zap size={18} fill="currentColor" />
          </span>
          <span>
            <b>PAKIERNIA</b>
            <small>U MATIEGO</small>
          </span>
        </button>
        <div className="top-actions">
          {tab === "workout" && activeSession ? <><button type="button" className="workout-clock" aria-label="Czas treningu i opcje" onClick={() => setWorkoutPanel("timer")}><span>{formatDuration(elapsedWorkoutSeconds)}</span>{activeSession.pausedAt != null && <small>Pauza</small>}</button><IconButton label="Opcje ćwiczenia" onClick={() => setWorkoutPanel("exercise")}><span aria-hidden="true">•••</span></IconButton></> : <><button type="button" className="p2-sync" aria-label={`Synchronizacja · ${syncStatus}`} onClick={() => setTab("settings")}><span className="status-dot" />{supabase ? syncConflict ? "Konflikt" : "Konto" : "Lokalnie"}</button>
          <IconButton label="Ustawienia" onClick={() => setTab("settings")}>
            <Settings2 size={18} />
          </IconButton>
          </>}
        </div>
      </header>
      <main className="content">
        {supabase && (!cloudHydrated || syncConflict || /ponów|oczekuje/i.test(syncStatus)) && <div className="sync-status" role="status">{syncStatus}{!syncConflict && <button type="button" onClick={retrySync}>Ponów</button>}</div>}
        {supabase && !cloudHydrated && <section className="card"><p>Nie wczytano danych konta. Ponów połączenie przyciskiem powyżej.</p></section>}
        {notice && <div className="notice" role="status">{notice}<button type="button" aria-label="Zamknij komunikat" onClick={() => setNotice("")}>×</button></div>}
        {cloudHydrated && activeSession && tab !== "workout" && tab !== "home" && <button className="secondary-cta" onClick={() => openWorkout()}>Wznów rozpoczęty trening <ArrowRight size={16} /></button>}
        {(!supabase || cloudHydrated) && <>
        {trainingTabs.some(([id]) => id === tab) && <SectionNav label="Widoki treningu" options={trainingTabs} value={tab} onChange={setTab}/>}
        {progressTabs.some(([id]) => id === tab) && <SectionNav label="Widoki progresu" options={progressTabs} value={tab} onChange={setTab}/>}
        {tab === "food" && <FoodPage key={authUser?.id || "local"} data={data} today={today} onPersist={updateData} quickMeal={quickMeal} onQuickClose={() => setQuickMeal(false)} />}
        {tab === "reports" && <ReportsPage key={selectedReport || "reports"} data={data} today={today} selectedWorkout={selectedReport} />}
        {tab === "regularity" && <><div className="page-heading"><h1>Regularność</h1></div>{calendarView}
          <RewardsPanel rewards={premiumInsights(workouts,completedDays,measurements)} expanded />
          <section className="card"><h2>Nawodnienie</h2><p>{displayNumber(water)} l dzisiaj</p><div className="p2-grid"><button type="button" onClick={() => changeWater(-0.2)}>− 0,2 l</button><button type="button" onClick={() => changeWater(0.2)}>+ 0,2 l</button></div></section></>}

        {tab === "home" && <HomeDashboard plans={availablePlans} selectedPlanId={selectedPlanId} activeSession={activeSession} workouts={workouts} completedDays={completedDays} measurements={measurements}
          setup={data.bodySetup?.status === "pending" && !activeSession ? <section className="body-setup-invite"><div><h2>Twój punkt startowy</h2></div><button type="button" className="primary-cta" onClick={() => setBodySetupOpen(true)}>Skonfiguruj profil</button><button type="button" className="secondary-cta" onClick={() => { if (!updateData(deferBodySetup)) setBodySetupError("Nie zapisano wyboru. Spróbuj ponownie."); }}>Później</button>{bodySetupError && <p role="alert" className="setup-error">{bodySetupError}</p>}</section> : null}
          today={today} water={water} weekWater={weekWater} weeklyGoal={data.preferences?.weeklyGoal}
          onStart={openWorkout} onPlans={() => setTab("plans")} onHistory={() => setTab("history")} onProgress={() => setTab("stats")} onBody={() => setTab("body")} onWater={changeWater}
          nutrition={<NutritionSummary rows={data.mealEntries.filter(row => row.date === today)} goals={data.nutritionGoals} title="Żywienie dzisiaj"
            action={<button type="button" onClick={() => { setQuickMeal(true); setTab("food"); }}>+ Posiłek</button>} />}
          calendar={calendarView} />}
        {tab === "plans" && (
          <>
            <div className="page-heading">
              <span className="eyebrow">TWOJA ORGANIZACJA</span>
              <h1>Plany treningowe</h1>
              <p>Buduj rutynę, do której chce się wracać.</p>
            </div>
            <div className="p2-grid"><button className="primary-cta" onClick={addPlan}><Plus size={18} /> Utwórz nowy plan</button>
              <button type="button" onClick={() => setImportOpen(true)}>Import z GPT</button></div>
            {plans.some(plan => plan.archived) && <button className="secondary-cta" type="button" onClick={() => setArchived(!archived)}>{archived ? "Pokaż aktywne plany" : "Pokaż archiwalne plany"}</button>}
            <div className="plan-list">
              {plans.length === 0 && <div className="empty-state">Nie masz jeszcze planu. Utwórz pierwszy powyżej.</div>}
              {plans.filter(plan => Boolean(plan.archived) === archived).map((plan) => {
                const planExercises = Array.isArray(plan.exercises) ? plan.exercises : [];
                const last = workouts.find(workout => workout.plan?.id === plan.id);
                return (
                <section className={`plan-card ${plan.color}`} key={plan.id}>
                  <div className="plan-top">
                    <span className="plan-symbol">
                      <Dumbbell size={19} />
                    </span>
                    <span className="eyebrow">{[plan.rotation,plan.days].filter(Boolean).join(" · ")}</span>
                    <IconButton
                      label="Edytuj plan"
                      onClick={() => setPlanEditor(plan)}
                    >
                      <Settings2 size={16} />
                    </IconButton>
                    <IconButton label="Opcje planu" onClick={() => setPlanOptions(plan)}><Ellipsis size={18}/></IconButton>
                  </div>
                  <h2>{planName(plan.name)}</h2>
                  <p>
                    {planExercises.length} ćwiczenia <span>·</span>{" "}
                    {plan.duration}
                  </p>
                  <div className="plan-exercises">
                    {planExercises.slice(0,3).map(id => <ExerciseThumb key={id} exercise={exercises.find(item => item.id === id)}/>)}
                  </div>
                  {last && <p>Ostatnio {displayDate(last.completedAt)}</p>}
                  {!plan.archived && <button
                    className="plan-start"
                    onClick={() => openWorkout(plan)}
                  >
                    <Zap size={15} fill="currentColor" /> {activeSession ? "Wznów" : "Rozpocznij"}
                  </button>}
                </section>
                );
              })}
            </div>
          </>
        )}
        {tab === "exercises" && (
          <>
            <div className="page-heading row-heading">
              <div>
                <span className="eyebrow">TWOJA BAZA</span>
                <h1>Ćwiczenia</h1>
                <p>{exercises.length} ćwiczeń · maszyny i wolne ciężary</p>
              </div>
              <button
                className="round-add"
                aria-label="Dodaj własne ćwiczenie"
                onClick={() => { setExerciseError(""); setModal("exercise"); }}
              >
                <Plus size={20} />
              </button>
            </div>
            <details className="catalog-tools"><summary>Własne ćwiczenia i uzupełnianie bazy</summary><p>Użyj +, aby dodać własne ćwiczenie. Możesz też przywrócić usunięte pozycje z bazy startowej.</p><button type="button" className="secondary-cta" onClick={() => { setExercises(current => [...current, ...defaultData.exercises.filter(item => !current.some(e => e.id === item.id || e.name === item.name))]); setNotice("Baza uzupełniona o brakujące ćwiczenia."); }}>Uzupełnij bazę ćwiczeń</button></details>
            <div className="search-box">
              <Search size={18} />
              <input
                placeholder="Szukaj ćwiczenia..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <SectionNav label="Zakres katalogu" options={[["all","Wszystkie"],["favourites","Ulubione"],["recent","Ostatnio używane"]]} value={scope} onChange={setScope}/>
            <div className="catalog-filters"><label>Sprzęt<select aria-label="Filtr sprzętu" value={equipment} onChange={event => setEquipment(event.target.value)}><option value="Wszystkie">Każdy sprzęt</option>{[...new Set(exercises.map(e => e.equipment))].sort((a,b) => a.localeCompare(b,"pl")).map(item => <option key={item}>{item}</option>)}</select></label><span>{filteredExercises.length} wyników</span><button type="button" className="catalog-density" aria-pressed={compactCatalog} onClick={()=>setCompactCatalog(value=>!value)}>Kompaktowa lista</button></div>
            <div className="category-scroll" aria-label="Partie mięśniowe">
              {["Wszystkie", ...new Set(exercises.map(e => e.category))].map(
                (item) => (
                  <button
                    key={item}
                    aria-pressed={category === item}
                    className={category === item ? "selected" : ""}
                    onClick={() => setCategory(item)}
                  >
                    {item}
                  </button>
                ),
              )}
            </div>
            <div className={`exercise-list premium-catalog${compactCatalog?" is-compact":""}`}>
              {[...new Set(filteredExercises.map(e => e.category))].map(group => <section className="exercise-group" key={group}><div className="exercise-group-heading"><h2>{group === "Klatka" ? "Klatka piersiowa" : group}</h2><span>{filteredExercises.filter(e => e.category === group).length} ćwiczeń</span></div>{filteredExercises.filter(e => e.category === group).map((exercise) => (
                <div className="p2-catalog-row" key={exercise.id}><section
                  className="exercise-row" role="button" tabIndex={0} aria-label={`Szczegóły: ${exercise.name}`} onKeyDown={event=>{if(event.key==="Enter" || event.key===" "){event.preventDefault();setModal(`rest-${exercise.id}`);}}}
                  key={exercise.id}
                  onClick={() => setModal(`rest-${exercise.id}`)}
                >
                  <ExerciseThumb exercise={exercise} decorative />
                  <div>
                    <span className="exercise-open">{exercise.name}</span>
                    <small>
                      {exercise.category} · {exercise.equipment} ·{" "}
                      {exercise.sets} serie × {exercise.reps} · przerwa{" "}
                      {Math.floor(exercise.rest / 60)}:
                      {String(exercise.rest % 60).padStart(2, "0")}
                    </small>
                  </div>
                  <ChevronRight size={18} aria-hidden="true"/>
                </section><button type="button" className="icon-button" aria-label={`Ulubione: ${exercise.name}`} aria-pressed={favourite(exercise.id)}
                  onClick={() => toggleFavourite(exercise.id)}><Star size={18} fill={favourite(exercise.id) ? "currentColor" : "none"} /></button></div>
              ))}</section>)}
              {filteredExercises.length === 0 && (
                <div className="empty-state">Nie znaleziono ćwiczeń.</div>
              )}
            </div>
          </>
        )}
        {tab === "workout" && activeSession && !currentExercise && <section className="card empty-session"><h1>Trening bez ćwiczeń</h1><p>Dodaj ćwiczenie z bazy lub zakończ sesję przez podsumowanie.</p><button type="button" className="primary-cta" onClick={() => setWorkoutPanel("add")}><Plus size={20} /> Dodaj inne ćwiczenie</button><button type="button" className="workout-menu-action" onClick={openFinishReview}>Zakończ trening</button></section>}
        {tab === "workout" && currentExercise && (
          <div className="workout-screen">
            <div className="workout-header p2-workout-header">
              <div className="workout-heading">
                <span className="eyebrow">
                  ĆWICZENIE {activeExerciseIndex + 1} /{" "}
                  {activeSession.exercises.length}
                </span>
                <h1>{currentExercise.name}</h1>
                <small>{currentExercise.category} · {currentSetGoal ?? "—"} × {currentExercise.reps}{currentExercise.repsMax ? `–${currentExercise.repsMax}` : ""}</small>
              </div>
              {(data.preferences?.exercisePhotoSize || "compact") === "compact" && <button type="button" className="p2-photo-button" aria-label="Powiększ zdjęcie ćwiczenia" onClick={() => setWorkoutPanel("photo")}><ExerciseThumb exercise={currentExercise} decorative eager/></button>}
              {data.preferences?.exercisePhotoSize === "hidden" && <IconButton label="Powiększ zdjęcie ćwiczenia" onClick={() => setWorkoutPanel("photo")}><Maximize2 size={19}/></IconButton>}
              <IconButton label="Notatki" onClick={() => setWorkoutPanel("notes")}><StickyNote size={18}/></IconButton>
            </div>
            <div className="workout-progress" role="progressbar" aria-label="Wykonane serie względem celu" aria-valuemin={0} aria-valuemax={workoutProgress.target} aria-valuenow={workoutProgress.sets}>
              <span
                style={{
                  width: `${workoutProgress.percent}%`,
                }}
              />
              <small>
                {workoutProgress.sets} z {workoutProgress.target} serii
              </small>
            </div>
            <label className="workout-session-picker">Ćwiczenia w sesji<select aria-label="Ćwiczenia w sesji" value={activeExerciseIndex} onChange={event=>setActiveExerciseIndex(Number(event.target.value))}>{activeSession.exercises.map((exercise,index)=><option key={exercise.id} value={index}>{index+1}. {exercise.name}{exercise.skipped?" · pominięte":exercise.sets.some(row=>row.completed)?" · są wykonane serie":""}</option>)}</select></label>
            <div className="workout-quick-actions"><button type="button" onClick={() => setWorkoutPanel("replace")}><RotateCcw size={16}/> Zamień</button><button type="button" disabled={currentExercise.skipped} onClick={() => setExerciseSkipped(true)}><SkipForward size={16}/> Pomiń</button><button type="button" onClick={() => setWorkoutPanel("exercise")}><Settings2 size={16}/> Opcje</button></div>
            {skipOffer != null && <div className="workout-skip-offer" role="status"><span>Pominięto: {activeSession.exercises.find(e => e.id === skipOffer)?.name}. Wyniki są zachowane do cofnięcia.</span><button type="button" onClick={undoSkipped}>Cofnij</button>{currentExercise.id === skipOffer && activeExerciseIndex < activeSession.exercises.length - 1 && <button type="button" onClick={() => setActiveExerciseIndex(activeExerciseIndex + 1)}>Następne ćwiczenie</button>}</div>}
            {data.preferences?.exercisePhotoSize === "large" && <button type="button" className="p2-photo-button p2-photo-large" aria-label="Powiększ zdjęcie ćwiczenia" onClick={() => setWorkoutPanel("photo")}><ExerciseThumb exercise={currentExercise} decorative eager/></button>}
            <button type="button" className="workout-last-result" aria-label="Ostatni trening — szczegóły ćwiczenia" onClick={() => setWorkoutPanel("history")}><History size={21} /><span><small>{previousExercise ? `Ostatni trening · ${displayDate(previousExercise.date)}` : "Ostatni trening"}</small><b>{previousExercise ? `${seriesLabel(previousExercise.sets.length)} · ${previousExercise.sets.slice(0, 3).map(historySetLabel).join(" / ") + (previousExercise.sets.length > 3 ? " …" : "")}` : "Brak wyników — ustal punkt wyjściowy"}</b></span><ChevronRight size={20} /></button>
            <section className="workout-exercise current-exercise card">
              {currentExercise.skipped && <div className="session-skipped-banner" role="status"><p>Ćwiczenie pominięte. Jego serie nie trafią do wyniku treningu.</p><button type="button" onClick={() => setExerciseSkipped(false)}>Cofnij pominięcie</button></div>}
              <div className="exercise-title">
                <span className={`exercise-icon ${currentExercise.color}`}>
                  <Dumbbell size={17} />
                </span>
                <div>
                  <h2>Twoje serie</h2>
                  <small>
                    {currentExercise.category} · cel {currentSetGoal ?? "—"} serii × {currentExercise.reps}{" "}
                    powtórzeń · przerwa {Math.floor(currentExercise.rest / 60)}:
                    {String(currentExercise.rest % 60).padStart(2, "0")}
                  </small>
                </div>
                <IconButton label="Menu ćwiczenia" onClick={() => setWorkoutPanel("exercise")}><span aria-hidden="true">•••</span></IconButton>
              </div>
              <ActiveSetEditor key={activeSession.id + ":" + currentExercise.id} exercise={currentExercise} targetSets={currentSetGoal} exerciseIndex={activeExerciseIndex} sessionId={activeSession.id} previous={previousExercise?.sets}
                onPersist={updateData} onConfirm={toggleSet} restModule={<CompactRest session={activeSession} seconds={restSeconds} onStart={startQuickRest} onAction={changeRest} onSettings={() => setWorkoutPanel("timer")} />} />
            </section>

          </div>
        )}
        {tab === "history" && <WorkoutHistory key={authUser?.id || "local"} data={data} onPersist={updateData} summary={summary} onCloseSummary={() => setSummary(null)} onReport={openTrainingReport} summaryTotals={sessionTotals(summary)} today={today} />}
        {tab === "stats" && (
          <>
            <div className="page-heading">
              <span className="eyebrow">KONSEKWENCJA &gt; MOTYWACJA</span>
              <h1>Twój postęp</h1>
              <p>Małe liczby. Duża różnica po czasie.</p>
            </div>
            <section className="stats-hero card"><div><span className="eyebrow">OBJĘTOŚĆ · OSTATNIE 7 DNI</span><h2>{displayNumber(last7Volume)} <small>kg</small></h2><span className="muted">{weekChange}</span></div></section>
            <section className="card chart-panel"><div className="card-head"><h2>Wyniki ćwiczenia</h2></div>
              <div className="chart-controls"><select aria-label="Ćwiczenie na wykresie" value={chartExerciseId} onChange={e => {setStatsExercise(e.target.value);setStatsReps("");}}>{chartExercises.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select><select aria-label="Zakres wykresu" value={statsRange} onChange={e => setStatsRange(Number(e.target.value))}><option value={7}>7 dni</option><option value={30}>30 dni</option><option value={90}>90 dni</option><option value={3650}>Cała historia</option></select></div>
              <SectionNav label="Metryka siły" options={[["weight","Ciężar"],["reps","Powt."],["volume","Objętość"],...(supports1RM ? [["1rm","Szac. 1RM"]] : [])]} value={metric} onChange={setStatsMetric}/>
              {metric === "weight" && repsOptions.length > 0 && <label>Porównywalne powtórzenia <select aria-label="Porównywalne powtórzenia" value={repsForWeight ?? ""} onChange={event => setStatsReps(event.target.value)}>{repsOptions.map(count => <option key={count}>{count}</option>)}</select></label>}
              {strengthPoints.length === 1 ? <p>{strengthPoints[0].date} · <strong>{displayNumber(strengthPoints[0].value)} {metric === "reps" ? "powt." : "kg"}</strong></p>
                : <TrendChart points={strengthPoints} unit={metric === "reps" ? "powt." : "kg"} />}
            </section>
            <section className="card chart-panel"><h2>Historia objętości</h2><TrendChart points={workoutVolumePoints(workouts)} unit="kg" ranges/></section>
            <section className="card chart-panel"><h2>Największy zapisany ciężar</h2>{!records.length && <p className="empty-state">Wyniki pojawią się po pierwszym treningu.</p>}{records.map(record => <div className="record" key={record.id}><div><span>{record.name}</span><b>{displayNumber(record.weight)} kg</b></div></div>)}</section>
            <RewardsPanel rewards={premiumInsights(workouts,completedDays,measurements)} expanded/>
          </>
        )}
        {tab === "settings" && <SettingsPage key={authUser?.id || "local"} data={data} user={authUser} cloud={Boolean(supabase)} syncStatus={syncStatus} syncConflict={syncConflict} onResolve={resolveConflict} conflictBackup={conflictBackup} onSync={retrySync} onSignOut={signOut} onPersist={updateData} onPreview={setThemePreview} onBack={() => setTab("home")} onProfile={() => setTab("body")} />}
        {tab === "body" && <MeasurementsPage key={authUser?.id || "local"} data={data} today={today} onPersist={updateData} owner={authUser?.id} />}
        </>}
      </main>
      {bodySetupOpen && cloudHydrated && <BodySetupWizard key={authUser?.id || "local"} data={data} today={today} onPersist={updateData} onClose={() => setBodySetupOpen(false)}/>}
      {tab === "workout" && currentExercise && <WorkoutNavigation index={activeExerciseIndex} count={activeSession.exercises.length} onPrevious={() => setActiveExerciseIndex(value => value - 1)} onNext={() => setActiveExerciseIndex(value => value + 1)} onFinish={openFinishReview}/>}
      {tab !== "workout" && <nav className="bottom-nav" aria-label="Nawigacja główna">
        {nav.map(({ id, label, icon: NavIcon, active }) => (
          <button
            className={active ? "active" : ""}
            aria-current={active ? "page" : undefined}
            onClick={() => { if (id === "reports") setSelectedReport(null); setTab(id); }}
            key={id}
          >
            <NavIcon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>}
      {workoutPanel === "photo" && currentExercise && <ExercisePhotoViewer exercise={currentExercise} onClose={() => setWorkoutPanel(null)} />}
      {workoutPanel === "timer" && activeSession && <WorkoutTimerSheet key={activeSession.id} session={activeSession} now={clockNow} onClose={() => setWorkoutPanel(null)}
        onToggle={() => { const now = Date.now(); const saved = changeSession(session => session.pausedAt != null ? resumeWorkoutClock(session, now) : pauseWorkoutClock(session, now)); if (saved) setClockNow(now); return saved; }}
        onRest={seconds => { const now = Date.now(); const saved = changeSession(session => ({ ...startSessionRest(session, seconds, currentExercise?.name || "Przerwa ręczna", now), manualRestSeconds: seconds })); if (saved) setClockNow(now); return saved; }}
        onRestAction={changeRest} onFinish={() => { setWorkoutPanel(null); openFinishReview(); }} />}
      {workoutPanel === "history" && currentExercise && <ExerciseHistorySheet exercise={currentExercise} sessions={exerciseSessions} onClose={() => setWorkoutPanel(null)} onProgress={() => { setStatsExercise(String(currentExercise.id)); setStatsRange(3650); setWorkoutPanel(null); setTab("stats"); }} />}
      {workoutPanel === "notes" && currentExercise && <WorkoutNotes session={activeSession} exercise={currentExercise}
        libraryNote={data.exerciseNotes?.[currentExercise.id]} onPersist={updateData} onClose={() => setWorkoutPanel(null)}/>}
      {(modal === "recover-time" || modal === "correct-time") && activeSession && <DialogSheet labelledBy="recover-training-title" onClose={() => {if (modal === "recover-time") setTab("home");setModal(null);}}>
        <header className="sheet-header"><h2 id="recover-training-title">{modal === "recover-time" ? "Wrócić do rozpoczętego treningu?" : "Popraw czas treningu"}</h2><IconButton label="Zamknij" onClick={() => {if (modal === "recover-time") setTab("home");setModal(null);}}><X size={18}/></IconButton></header>
        <div className="sheet-body">
          <p>Dotychczasowy czas licznika {formatDuration(elapsedWorkoutSeconds)}.</p>
          <label>Czas w minutach<input min="0" max="360" type="number" step="1" value={reviewMinutes} onChange={event => setReviewMinutes(event.target.value)} /></label>
          {finishError && <p role="alert" className="form-error">{finishError}</p>}
        </div>
        <footer className="sheet-footer">
          <button type="button" className="primary-cta" disabled={reviewMinutes === ""} onClick={() => {
            try {
              const now = Date.now();
              if (changeSession(session => reviewWorkoutClock(session, { now, minutes: reviewMinutes }))) { setClockNow(now); setModal(modal === "correct-time" ? "finish" : null); }
            } catch (error) { setFinishError(error.message); }
          }}>Zapisz poprawiony czas</button>
          {modal === "recover-time" && <>
            <button type="button" onClick={() => { if (changeSession(session => reviewWorkoutClock(session))) setModal(null); }}>Wznów z dotychczasowym czasem</button>
            <button type="button" onClick={() => { setDiscardSessionId(activeSession.id); setModal("discard"); }}>Odrzuć sesję</button>
          </>}
        </footer>
      </DialogSheet>}
      {["add", "replace", "parameters"].includes(workoutPanel) && activeSession && (currentExercise || workoutPanel === "add") && <SessionExerciseEditor
        key={workoutPanel + activeSession.id + (currentExercise?.id ?? "empty")} mode={workoutPanel} session={activeSession} exercise={currentExercise || { name: "", sets: [], reps: 10, rest: 90 }} exercises={exercises}
        onClose={() => setWorkoutPanel(null)} onApply={(selected, values, confirmed) => changeSession(session =>
          workoutPanel === "add" ? addSessionExercise(session, selected, values, workouts) : workoutPanel === "replace" ? replaceSessionExercise(session, activeExerciseIndex, selected, values, confirmed, workouts) : editSessionTargets(session, activeExerciseIndex, values))} />}
      {workoutPanel === "exercise" && currentExercise && <SessionExerciseMenu exercise={currentExercise} session={activeSession}
        onClose={() => setWorkoutPanel(null)} onAddSet={() => { if (addSet()) setWorkoutPanel(null); }} onMode={setWorkoutPanel}
        onSkip={() => setExerciseSkipped(!currentExercise.skipped)} onRemove={confirmed => { const saved = changeSession(session => removeSessionExercise(session, activeExerciseIndex, confirmed)); if (saved) setWorkoutPanel(null); return saved; }}
        onJump={index => { setActiveExerciseIndex(index); setWorkoutPanel(null); }} onCollapse={() => { setWorkoutPanel(null); setTab("home"); }}
        onFinish={() => { setWorkoutPanel(null); openFinishReview(); }} />}
      {modal === "finish" && activeSession && <DialogSheet labelledBy="finish-title" onClose={() => setModal(null)} className="finish-review">
        <header className="sheet-header"><h2 id="finish-title">Zakończyć trening?</h2><IconButton label="Wróć do treningu" onClick={() => setModal(null)}><X size={18} /></IconButton></header>
        <div className="sheet-body">
          <div className="finish-counts"><div><b data-testid="finish-set-count">{totals.sets}</b><span>zatwierdzonych serii</span></div><div><b data-testid="finish-rep-count">{totals.reps}</b><span>powtórzeń</span></div><div><b data-testid="finish-volume">{displayNumber(totals.volume)} kg</b><span>objętość obciążenia</span></div></div>
          {elapsedWorkoutSeconds > MAX_WORKOUT_SECONDS && <div className="sheet-hint"><p>Czas do weryfikacji. Zapisany czas nie wejdzie do średniej do chwili korekty.</p>
            <button type="button" onClick={() => { setReviewMinutes(""); setFinishError(""); setModal("correct-time"); }}>Popraw czas</button></div>}
          {activeSession.exercises.some(e => e.skipped) && <p className="sheet-hint">Pominięte ćwiczenia: {activeSession.exercises.filter(e => e.skipped).length}. Ich serie nie będą zapisane w wyniku.</p>}
          {totals.drafts > 0 && <p className="sheet-hint">Niezatwierdzone serie: {totals.drafts}. Nie będą zapisane. Wróć do treningu, aby je zatwierdzić.</p>}
          {filledSetCount === 0 && <p className="sheet-hint">Brak serii do zapisania. Możesz wrócić do ćwiczeń albo odrzucić sesję.</p>}
          {filledSetCount > 0 && <details className="finish-set-list"><summary>Sprawdź serie</summary>{activeSession.exercises.filter(e => !e.skipped && e.sets.some(s => !s.skipped && validSet(s))).map(e => <div key={e.id}><b>{e.name}</b>{e.sets.map((s,i) => !s.skipped && validSet(s) && <p key={i}>{i + 1}. {seriesResultLabel(e,s)} · {s.completed ? "✓" : "niezatwierdzona — nie zapisujemy"}</p>)}</div>)}</details>}
          {finishError && <p className="form-error" role="alert">{finishError}</p>}
        </div>
        <footer className="sheet-footer">
          {completedSetCount > 0 ? <button type="button" className="primary-cta" onClick={finishWorkout}>Zapisz trening</button> : <button type="button" className="primary-cta" onClick={() => setModal(null)}>Wróć do treningu</button>}
          <div className="sheet-secondary-actions">
            {completedSetCount > 0 && <button type="button" onClick={() => setModal(null)}>Kontynuuj</button>}
            <button type="button" className="danger-action" aria-label="Odrzuć trening bez zapisu" onClick={() => {
              setFinishError("");
              if (confirmedSessionSetCount(activeSession) > 0) { setDiscardSessionId(activeSession.id); setModal("discard"); }
              else discardWorkout();
            }}>Odrzuć bez zapisu</button>
          </div>
        </footer>
      </DialogSheet>}
      {modal === "discard" && activeSession && <DialogSheet labelledBy="discard-title" onClose={() => setModal(null)} className="finish-review">
        <header className="sheet-header"><h2 id="discard-title">Usunąć cały rozpoczęty trening?</h2></header>
        <div className="sheet-body">
          <p>Zapisane w nim serie zostaną utracone</p>
          <p><b>{planName(activeSession.plan?.name) || "Trening"}</b></p>
          <p>Liczba wykonanych serii: <b>{confirmedSessionSetCount(activeSession)}</b></p>
          {finishError && <p className="form-error" role="alert">{finishError}</p>}
        </div>
        <footer className="sheet-footer">
          <button type="button" className="primary-cta" onClick={() => setModal(null)}>Wróć do treningu</button>
          <button type="button" className="workout-menu-action session-remove-action" onClick={() => discardWorkout(true, discardSessionId)}>Usuń trening</button>
        </footer>
      </DialogSheet>}
      {planEditor && <PlanEditor key={planEditor.id} plan={planEditor} isNew={!plans.some(plan => plan.id === planEditor.id)} exercises={exercises} onPersist={updateData} onSaved={setActivePlan} onClose={() => setPlanEditor(null)} />}
      {importOpen && <PlanImport exercises={exercises} onClose={() => setImportOpen(false)} onSave={(plan, additions) => updateData(current => ({
        ...current, plans: [...current.plans,plan], exercises: [...current.exercises,...additions],
      }))}/>}
      {planOptions && <DialogSheet labelledBy="plan-menu-title" onClose={() => setPlanOptions(null)}>
        <header className="sheet-header"><h2 id="plan-menu-title">{planName(planOptions.name)}</h2><IconButton label="Zamknij" onClick={() => setPlanOptions(null)}><X size={18}/></IconButton></header>
        <div className="sheet-body">
          <button type="button" className="secondary-cta" onClick={() => {
            const copy = { ...planOptions,id:crypto.randomUUID(),name:`${planName(planOptions.name)} · kopia`,archived:false };
            setPlanEditor(copy); setPlanOptions(null);
          }}>Duplikuj plan</button>
          <button type="button" className="secondary-cta" onClick={() => {
            if (updateData(current => ({ ...current, plans: current.plans.map(row => row.id === planOptions.id ? {...row,archived:!row.archived} : row) }))) setPlanOptions(null);
          }}>{planOptions.archived ? "Przywróć plan" : "Archiwizuj plan"}</button>
          <button type="button" className="danger-action" onClick={() => {
            if (window.confirm("Usunąć plan? Zapisane treningi i ćwiczenia pozostaną dostępne.") &&
              updateData(current => ({ ...current, plans: current.plans.filter(row => row.id !== planOptions.id) }))) setPlanOptions(null);
          }}>Usuń plan</button>
        </div>
      </DialogSheet>}
      {detailPhoto && <ExercisePhotoViewer exercise={detailPhoto} onClose={() => { setModal(`rest-${detailPhoto.id}`); setDetailPhoto(null); }}/>}
      {exerciseEditor && (
        <DialogSheet labelledBy="edit-exercise-title" onClose={() => setExerciseEditor(null)} onSubmit={saveExercise} className="exercise-sheet">
          <header className="sheet-header"><h2 id="edit-exercise-title">Edytuj ćwiczenie</h2><IconButton label="Zamknij" onClick={() => setExerciseEditor(null)}><X size={18} /></IconButton></header>
          <div className="sheet-body">
            <label>Nazwa ćwiczenia<input name="name" defaultValue={exerciseEditor.name} required /></label>
            <label>Partia<select name="category" aria-label="Partia" defaultValue={exerciseEditor.category}>{[...new Set([exerciseEditor.category, "Klatka", "Plecy", "Nogi", "Barki", "Biceps", "Triceps", "Brzuch"])].filter(Boolean).map(item => <option key={item}>{item}</option>)}</select></label>
            <label>Sprzęt<select name="equipment" aria-label="Sprzęt" defaultValue={exerciseEditor.equipment}>{[...new Set([exerciseEditor.equipment, "Hantle", "Sztanga", "Wyciąg", "Masa ciała", "Maszyna", "Suwnica Smitha"])].filter(Boolean).map(item => <option key={item}>{item}</option>)}</select></label>
            <ExercisePhotoField value={exerciseEditor.customPhoto} onChange={customPhoto => setExerciseEditor(current => ({ ...current, customPhoto }))} onBusy={setPhotoBusy} />
            <details className="exercise-more-options"><summary>Więcej opcji</summary><button type="button" className="danger-action" onClick={() => { if (window.confirm("Usunąć ćwiczenie z bazy i planów? Zapisane treningi pozostaną w historii.")) deleteExercise(exerciseEditor.id); }}>Usuń ćwiczenie</button></details>
            {exerciseError && <p className="form-error" role="alert">{exerciseError}</p>}
          </div>
          <footer className="sheet-footer"><button className="primary-cta" type="submit" disabled={photoBusy}><Check size={18} />{photoBusy ? "Przygotowuję zdjęcie…" : "Zapisz zmiany"}</button></footer>
        </DialogSheet>
      )}
      {typeof modal === "string" &&
        modal.startsWith("rest-") &&
        (() => {
          const exercise = exercises.find(
            item => String(item.id) === modal.slice(5),
          );
          if (!exercise) return null;
          const previous = exerciseHistory(workouts, exercise.id)[0];
          const best = records.find(row => row.id === exercise.id);
          return (
            <div className="modal-backdrop" onClick={() => setModal(null)}>
              <form
                className="modal"
                onSubmit={(event) => saveRest(event, exercise.id)}
                onClick={(event) => event.stopPropagation()}
              >
                <div className="modal-head">
                  <div>
                    <span className="eyebrow">USTAWIENIA ĆWICZENIA</span>
                    <h2>{exercise.name}</h2>
                  </div>
                  <IconButton label="Zamknij" onClick={() => setModal(null)}>
                    <X size={18} />
                  </IconButton>
                </div>
                <ExerciseVisual exercise={exercise} />
                <button type="button" className="secondary-cta" onClick={() => { setDetailPhoto(exercise); setModal(null); }}><Maximize2 size={17}/> Powiększ zdjęcie</button>
                <div className="p2-grid"><button type="button" className="secondary-cta" aria-pressed={favourite(exercise.id)} onClick={() => toggleFavourite(exercise.id)}><Star size={16}/> {favourite(exercise.id) ? "Zapisane w ulubionych" : "Dodaj do ulubionych"}</button>
                  <button type="button" className="secondary-cta" onClick={() => { setStatsExercise(String(exercise.id));setStatsRange(3650);setModal(null);setTab("stats"); }}>Historia i wykres</button></div>
                {previous && <div><small>Ostatnio {displayDate(previous.date)}</small><p>{previous.sets.map(historySetLabel).join(" · ")}</p></div>}
                {best && <p>Największy zapisany ciężar <b>{displayNumber(best.weight)} kg</b></p>}
                <button type="button" className="secondary-cta" onClick={() => openExerciseEditor(exercise)}><Pencil size={16} />Edytuj ćwiczenie i zdjęcie</button>
                <label>Dodaj do istniejącego planu<select name="attachPlan" defaultValue=""><option value="">Wybierz plan</option>
                  {availablePlans.filter(plan => !plan.exercises.includes(exercise.id)).map(plan => <option key={plan.id} value={plan.id}>{planName(plan.name)}</option>)}</select></label>
                <label>
                  Przerwa między seriami
                  <input name="rest" type="number" min="0" max="3600" required defaultValue={exercise.rest} />
                </label>
                <label>Skok ciężaru (kg)<input name="weightStep" type="number" min=".05" max="100" step="any" defaultValue={exercise.weightStep ?? 2.5} required/></label>
                <label>Stała notatka<textarea name="note" defaultValue={data.exerciseNotes?.[exercise.id] || ""}/></label>
                <button className="primary-cta" type="submit">
                  <Check size={18} /> Zapisz szczegóły
                </button>
              </form>
            </div>
          );
        })()}
      {modal === "exercise" && <DialogSheet labelledBy="add-exercise-title" onClose={() => setModal(null)} onSubmit={addExercise} className="exercise-sheet">
        <header className="sheet-header"><h2 id="add-exercise-title">Dodaj ćwiczenie</h2><IconButton label="Zamknij" onClick={() => setModal(null)}><X size={18} /></IconButton></header>
        <div className="sheet-body">
          <label>Nazwa ćwiczenia<input value={newExercise.name} onChange={event => setNewExercise(current => ({ ...current, name: event.target.value }))} placeholder="np. Wznosy bokiem" required /></label>
          <label>Partia<select aria-label="Partia" value={newExercise.category} onChange={event => setNewExercise(current => ({ ...current, category: event.target.value }))}>{["Klatka", "Plecy", "Nogi", "Barki", "Biceps", "Triceps", "Brzuch"].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Sprzęt<select aria-label="Sprzęt" value={newExercise.equipment} onChange={event => setNewExercise(current => ({ ...current, equipment: event.target.value }))}>{["Hantle", "Sztanga", "Wyciąg", "Masa ciała", "Maszyna", "Suwnica Smitha"].map(item => <option key={item}>{item}</option>)}</select></label>
          <ExercisePhotoField value={newExercise.customPhoto} onChange={customPhoto => setNewExercise(current => ({ ...current, customPhoto }))} onBusy={setPhotoBusy} />
          {exerciseError && <p className="form-error" role="alert">{exerciseError}</p>}
        </div>
        <footer className="sheet-footer"><button className="primary-cta" type="submit" disabled={photoBusy}><Plus size={18} />{photoBusy ? "Przygotowuję zdjęcie…" : "Dodaj do bazy"}</button></footer>
      </DialogSheet>}
    </div>
  );
}

