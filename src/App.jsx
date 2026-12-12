import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  Check,
  Dumbbell,
  LayoutDashboard,
  Plus,
  Square,
  Settings2,
  X,
  Zap,
  RotateCcw,
  ChevronDown,
  Pencil,
  Trash2,
  Maximize2,
  Utensils,
  ClipboardList,
  StickyNote,
  Ellipsis,
} from "lucide-react";
import "./styles.css";
import { StrengthDetail, StrengthPage } from "./StrengthPage.jsx";
import { ExerciseCatalogList } from "./ExerciseCatalogList.jsx";
import { ExerciseFilters, matchesExercise, recentExerciseIds } from "./ExerciseFilters.jsx";
import { WorkoutExerciseList } from "./WorkoutExerciseList.jsx";
import { useRestSignal } from "./useRestSignal.js";
import { SettingsPage } from "./SettingsPage";
import { themeFor, themeTokens } from "./preferences.js";
import "./theme.css";
import { MeasurementsPage } from "./MeasurementsPage";
import { BodySetupWizard } from "./BodySetupWizard";
import { deferBodySetup } from "./bodySetup.js";
import { HomeDashboard, RegularityDetails } from "./HomeDashboard";
import { RewardsPanel } from "./RewardsPanel";
import { premiumInsights } from "./motivation.js";
import "./PremiumCatalog.css";
import { PlanEditor } from "./PlanEditor";
import { newPlanDraft } from "./formDrafts.js";
import { ActiveSetEditor } from "./ActiveSetEditor";
import { confirmPlannedSeries } from "./activeSeries.js";
import { confirmationRow, navigateSession, seriesResultLabel, sessionProgress, sessionTotals } from "./workoutSession.js";
import { WorkoutHistory } from "./WorkoutHistory.jsx";
import { SectionNav } from "./SectionNav.jsx";
import { ExerciseThumb } from "./ExerciseThumb.jsx";
import { WorkoutNotes } from "./WorkoutNotes.jsx";
import { PlanImport } from "./PlanImport.jsx";
import { usePhotoRemovalQueue } from "./ProgressPhotos.jsx";
import { FoodPage } from "./FoodPage.jsx";
import { ReportsPage } from "./ReportsPage.jsx";
import "./Pakiernia2.css";
import { MAX_WORKOUT_SECONDS, withHistory } from "./workoutHistory.js";
import "./WorkoutHistory.css";
import { supabase } from "./supabase";
import { catalog, starterExercises } from "./catalog";
import { useTrainingData } from "./useTrainingData";
import { dateKey, number, createSession, completeSession, validSet, trainingAttendance, planName, weekDates } from "./training";
import { ExerciseVisual } from "./Visuals";
import { DialogSheet } from "./DialogSheet";
import { activeSeriesIndex } from "./activeSeries.js";
import { exerciseHistory, exerciseHistoryIndex } from "./exerciseHistory.js";
import { isBuiltInExercise } from "./exerciseMetadata.js";
import { ExerciseMetadataFields, readTrainingMetadata } from "./ExerciseMetadataFields.jsx";
import { MuscleMap } from "./MuscleMap.jsx";
import { ExerciseRecords, RecordCenter } from "./RecordCenter.jsx";
import { recordCatalog } from "./performanceRecords.js";
import "./Performance.css";
import { PreviousWorkout, SavedSeries } from "./ExerciseResults.jsx";
import { ExerciseHistorySheet } from "./ExerciseHistorySheet";
import { SessionExerciseMenu } from "./SessionExerciseMenu";
import { SessionExerciseEditor } from "./SessionExerciseEditor";
import { CompactRest } from "./CompactRest";
import { WorkoutNavigation } from "./WorkoutNavigation";
import "./PremiumWorkout.css";
import "./UXRefinement.css";
import "./RedesignCheckpoint.css";
import "./RedesignRelease.css";
import "./GraphiteLite.css";
import "./FinalPolish.css";
import { WorkoutTimerSheet } from "./WorkoutTimerSheet";
import { ExercisePhotoViewer } from "./ExercisePhotoViewer";
import { formatClock, workoutElapsedSeconds, restRemainingSeconds, pauseWorkoutClock, resumeWorkoutClock, startSessionRest, pauseSessionRest, resumeSessionRest, extendSessionRest, skipSessionRest, idleWorkoutSince, reviewWorkoutClock } from "./trainingClock.js";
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
const progressTabs = [["stats", "Siła"], ["body", "Sylwetka"], ["regularity", "Regularność"], ["muscles", "Mięśnie"], ["records", "Rekordy"]];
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
  const theme = themeFor(themePreview || data.preferences?.theme).id;
  const light = theme === "light";
  const photoSize = data.preferences?.exercisePhotoSize || (light ? "large" : "compact");
  useLayoutEffect(() => {
    const color = light || (supabase && !authUser) ? "#f4f7ff" : "#101518";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content",color);
  },[light,authUser]);
  usePhotoRemovalQueue(authUser?.id,cloudHydrated ? data.progressPhotoDeletes : null,updateData);
  useEffect(() => { setBodySetupOpen(false); setBodySetupError(""); }, [authUser?.id]);
  useEffect(() => { setThemePreview(null); }, [tab, authUser?.id]);
  const { plans, exercises, measurements, workouts, completedDays, waterByDate, activeSession } = data;
  const setExercises = value => update("exercises", value);
  
  useEffect(() => {
    setTab("home"); setModal(null); setWorkoutPanel(null); setSkipOffer(null); setPlanEditor(null); setExerciseEditor(null);
    setPlanOptions(null); setPlanPreview(null); setImportOpen(false); setDetailPhoto(null); setSelectedReport(null); setQuickMeal(false);
    setSelectedPlanId(null); setStatsExercise(""); setSelectedHistory(null); setStrengthPhoto(null); setSummary(null); setNotice(""); setNewExercise({ name: "", category: "Klatka", equipment: "Hantle" }); setExerciseError("");
  }, [authUser?.id]);
  const [notice, setNotice] = useState("");
  const [summary, setSummary] = useState(null);
  const [statsExercise, setStatsExercise] = useState("");
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [strengthPhoto, setStrengthPhoto] = useState(null);
  const enableRestSignal = useRestSignal(activeSession, data.preferences?.restSignal, setNotice);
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
  function movePlan(plan, offset) {
    return updateData(current => {
      const available = current.plans.filter(item => Boolean(item.archived) === Boolean(plan.archived));
      const from = available.findIndex(item => item.id === plan.id);
      if (from < 0 || !available[from+offset]) return current;
      const neighbour = available[from+offset];
      return { ...current, plans: current.plans.map(item => item.id === plan.id ? neighbour : item.id === neighbour.id ? available[from] : item) };
    });
  }
  const [exerciseEditor, setExerciseEditor] = useState(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [equipment, setEquipment] = useState("");
  const [compactCatalog, setCompactCatalog] = useState(false);
  const [scope, setScope] = useState("all");
  const [archived, setArchived] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [planOptions, setPlanOptions] = useState(null);
  const [planPreview, setPlanPreview] = useState(null);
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
  const recentExercises = useMemo(() => recentExerciseIds(workouts),[workouts]);
  const favourite = id => Boolean(data.exerciseFavourites?.[id]);
  function toggleFavourite(id) {
    updateData(current => ({ ...current, exerciseFavourites: { ...current.exerciseFavourites, [id]: !current.exerciseFavourites?.[id] } }));
  }
  const catalogFilters = { query, category, equipment, scope };
  const filteredExercises = exercises.filter(exercise => matchesExercise(exercise,catalogFilters,data.exerciseFavourites,recentExercises));
  const catalogSetters = { query:setQuery, category:setCategory, equipment:setEquipment, scope:setScope };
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
  const needsPerformanceHistory = ["stats","body","records","history"].includes(tab);
  const performanceHistories = useMemo(() => needsPerformanceHistory ? exerciseHistoryIndex(workouts) : null,[workouts,needsPerformanceHistory]);
  const performanceItems = useMemo(() => performanceHistories ? recordCatalog(workouts,exercises,performanceHistories) : [],[workouts,exercises,performanceHistories]);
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
  const toggleSet = (index, revision) => {
    if (currentExercise.skipped) return false;
    const now = Date.now();
    const saved = changeSession(session => {
      const exercise = session.exercises[activeExerciseIndex], row = exercise.sets[index];
      if (exercise.skipped) return session;
      if (!row || (revision && JSON.stringify(row) !== revision.expected)) throw new Error("Seria zmieniła się. Otwórz ją ponownie.");
      const prepared = { ...confirmationRow(exercise,revision ? {...row,...revision.values} : row), confirmedAt:row.confirmedAt ?? now };
      if (!validSet(prepared)) throw new Error("Sprawdź obciążenie i liczbę powtórzeń.");
      const updated = confirmPlannedSeries({...exercise,sets:exercise.sets.map((set,i) => i === index ? prepared : set)},index,previousExercise?.sets || [],currentSetGoal);
      const next = { ...session, exercises: session.exercises.map((item,i) => i === activeExerciseIndex ? updated : item) };
      return row.completed ? next : startSessionRest(next, exercise.rest ?? 90, exercise.name, now);
    });
    if (saved) { setClockNow(now); setNotice(""); enableRestSignal(); }
    return saved;
  };
  const setSessionPhotoSize = exercisePhotoSize => updateData(current => ({...current, preferences: {...current.preferences, exercisePhotoSize}}));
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
    const trainingMetadata = readTrainingMetadata(new FormData(event.currentTarget));
    const saved = updateData(current => ({ ...current, exercises: [...current.exercises,
      { ...newExercise, trainingMetadata, name: newExercise.name.trim(), id: Date.now(), sets: 3, reps: 10, rest: 90, color: "lime" }] }));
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
  const attachToPlan = (event, exerciseId) => {
    event.preventDefault();
    const planId = new FormData(event.currentTarget).get("attachPlan");
    if (!planId) return;
    try {
      const saved = updateData(current => {
        const plan = current.plans.find(item => String(item.id) === planId && !item.archived);
        if (!plan || !current.exercises.some(item => item.id === exerciseId)) throw new Error("Plan lub ćwiczenie nie są już dostępne.");
        if (plan.exercises.some(id => String(id) === String(exerciseId))) throw new Error("Ćwiczenie jest już w tym planie.");
        return {...current,plans:current.plans.map(item => item.id === plan.id ? {...item,exercises:[...item.exercises,exerciseId]} : item)};
      });
      if (saved) {setExerciseError("");setModal("rest-"+exerciseId);setNotice("Dodano ćwiczenie do planu.");}
      else setExerciseError("Nie udało się dodać ćwiczenia. Spróbuj ponownie.");
    } catch (cause) {setExerciseError(cause.message);}
  };
  const saveExercise = (event) => {
    event.preventDefault();
    if (photoBusy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    if (!name) { setExerciseError("Podaj nazwę ćwiczenia."); return; }
    const rest = Number(form.get("rest")), weightStep = Number(form.get("weightStep"));
    if (!Number.isInteger(rest) || rest < 0 || rest > 3600 || !Number.isFinite(weightStep) || weightStep < .05 || weightStep > 100) {setExerciseError("Sprawdź długość przerwy i skok ciężaru.");return;}
    const updated = { name, category: form.get("category"), equipment: form.get("equipment"), rest, weightStep, customPhoto: exerciseEditor.customPhoto,
      ...(!isBuiltInExercise(exerciseEditor.id) ? { trainingMetadata:readTrainingMetadata(form) } : {}) };
    const saved = updateData(current => ({ ...current, exerciseNotes:{...current.exerciseNotes,[exerciseEditor.id]:String(form.get("note") || "").trim()}, exercises: current.exercises.map(exercise => exercise.id === exerciseEditor.id ? {...exercise,...updated} : exercise) }));
    if (!saved) { setExerciseError("Nie udało się zapisać. Zwolnij miejsce na urządzeniu lub usuń zdjęcie i spróbuj ponownie."); return; }
    setModal("rest-"+exerciseEditor.id);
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
    { id: "home", label: "Dziś", icon: light ? CalendarDays : LayoutDashboard, active: tab === "home" },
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
  const { dates: trainingDates, manualDays } = trainingAttendance(workouts, completedDays);
  const thisWeek = weekDates();
  const weeklyCount = tab === "regularity" ? workouts.filter(row => thisWeek.includes(dateKey(row.completedAt))).length + manualDays.filter(day => thisWeek.includes(day)).length : 0;
  const regularity = useMemo(() => tab === "regularity" ? premiumInsights(workouts,completedDays,measurements) : null,[tab,workouts,completedDays,measurements]);
  const openTrainingReport = id => { setSelectedReport(id); setTab("reports"); };
  const openHistoryWorkout = id => { setWorkoutPanel(null); setSelectedHistory(id); setTab("history"); };
  const openStrength = id => { setStatsExercise(String(id)); setModal(null); setTab("stats"); };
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
  const pendingSeries = currentExercise ? activeSeriesIndex(currentExercise) : -1;
  const completedSetCount = totals.sets;
  const filledSetCount = totals.sets + totals.drafts;
  const changeWater = amount => update("waterByDate", current => ({ ...current, [today]: Math.max(0, Number(((current[today] || 0) + amount).toFixed(1))) }));
  if (supabase && authLoading) return <div className="auth-screen"><div className="auth-card"><span className="brand-mark"><Zap size={20} fill="currentColor" /></span><h1>Ładowanie profilu</h1><p>Sprawdzam Twoje dane treningowe.</p></div></div>;
  if (supabase && !authUser) return <div className="auth-screen"><form className="auth-card" onSubmit={submitAuth}><span className="brand-mark"><Zap size={20} fill="currentColor" /></span><span className="eyebrow">PAKIERNIA U MATIEGO</span><h1>{authMode === "login" ? "Wróć do swojego progresu" : "Załóż konto"}</h1><p>{authMode === "login" ? "Zaloguj się, aby mieć swoje plany, wyniki i odznaki na każdym urządzeniu." : "Twoje treningi i pomiary będą prywatne i zsynchronizowane."}</p><label>Email<input type="email" name="email" autoComplete="email" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} required /></label><label>Hasło<input type="password" name="password" autoComplete={authMode==="login"?"current-password":"new-password"} minLength={6} value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} required /></label>{authError && <div className="auth-error">{authError}</div>}<button className="primary-cta" type="submit">{authMode === "login" ? "Zaloguj się" : "Utwórz konto"}</button><button className="auth-switch" type="button" onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setAuthError(""); }}>{authMode === "login" ? "Nie mam jeszcze konta" : "Mam już konto"}</button></form></div>;

  return (
    <div data-theme={theme} data-tab={tab} style={themeTokens(theme)} className={`app-shell pakiernia2${tab === "workout" ? " is-workout" : tab === "home" ? " is-home" : tab === "exercises" ? " is-catalog" : ""}`}>
      <header className="topbar">
        {tab === "workout" && activeSession ? <>
          <IconButton label="Minimalizuj trening" onClick={() => setTab("home")}><ChevronLeft size={22}/></IconButton>
          <div className="session-plan-title"><strong>{activeSession.plan?.name ? planName(activeSession.plan.name) : "Trening"}</strong>{currentExercise && <button type="button" className="workout-session-picker" onClick={() => setWorkoutPanel("list")} aria-label="Ćwiczenia w sesji">Ćwiczenie {activeExerciseIndex + 1} z {activeSession.exercises.length} <ChevronDown size={14}/></button>}</div>
        </> : <button className="brand" onClick={() => setTab("home")}>
          <span className="brand-mark">
            <Zap size={18} fill="currentColor" />
          </span>
          <span>
            <b>PAKIERNIA</b>
            <small>U MATIEGO</small>
          </span>
        </button>}
        <div className="top-actions">
          {tab === "workout" && activeSession ? <><button type="button" className="workout-clock" aria-label="Czas treningu i opcje" onClick={() => setWorkoutPanel("timer")}><span>{formatClock(elapsedWorkoutSeconds)}</span>{activeSession.pausedAt != null && <small>Pauza</small>}</button>{!currentExercise && <IconButton label="Opcje ćwiczenia" onClick={() => setWorkoutPanel("exercise")}><Ellipsis size={20}/></IconButton>}</> : <><button type="button" className="p2-sync" aria-label={`Synchronizacja · ${syncStatus}`} onClick={() => setTab("settings")}><span className="status-dot" />{supabase ? syncConflict ? "Konflikt" : "Konto" : "Lokalnie"}</button>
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
        {progressTabs.some(([id]) => id === tab) && <div className="progress-subnav">{light && tab==="stats" && !statsExercise && <h1>Progres</h1>}<SectionNav label="Widoki progresu" options={progressTabs} value={tab} onChange={setTab}/></div>}
        {tab === "food" && <FoodPage key={authUser?.id || "local"} data={data} today={today} onPersist={updateData} quickMeal={quickMeal} onQuickClose={() => setQuickMeal(false)} />}
        {tab === "reports" && <ReportsPage key={selectedReport || "reports"} data={data} today={today} selectedWorkout={selectedReport} />}
        {tab === "regularity" && <><div className="page-heading"><h1>Regularność</h1></div>
          <section className="s2-card regularity-goal"><div><h2>Cel tygodnia</h2><strong>{weeklyCount} / {data.preferences?.weeklyGoal ?? 3} treningi</strong></div><progress aria-label="Realizacja tygodniowego celu" max={data.preferences?.weeklyGoal ?? 3} value={weeklyCount}/></section>
          {calendarView}
          {regularity.weeklyRecord && <section className="s2-card"><h2>Rekord tygodnia</h2><p>{regularity.weeklyRecord.name} · {displayNumber(regularity.weeklyRecord.weight)} kg × {regularity.weeklyRecord.reps}</p></section>}
          <RewardsPanel rewards={regularity} expanded />
          <RegularityDetails data={data} rewards={regularity} water={water} weekWater={weekWater} onWater={changeWater}/></>}

        {tab === "home" && <HomeDashboard light={light} nickname={data.preferences?.nickname || authUser?.user_metadata?.first_name} plans={availablePlans} selectedPlanId={selectedPlanId} activeSession={activeSession} workouts={workouts} completedDays={completedDays} measurements={measurements}
          setup={data.bodySetup?.status === "pending" && !activeSession ? <section className="body-setup-invite"><div><h2>Twój punkt startowy</h2></div><button type="button" className="primary-cta" onClick={() => setBodySetupOpen(true)}>Skonfiguruj profil</button><button type="button" className="secondary-cta" onClick={() => { if (!updateData(deferBodySetup)) setBodySetupError("Nie zapisano wyboru. Spróbuj ponownie."); }}>Później</button>{bodySetupError && <p role="alert" className="setup-error">{bodySetupError}</p>}</section> : null}
          today={today} water={water} weeklyGoal={data.preferences?.weeklyGoal}
          exercises={exercises} meals={data.mealEntries.filter(row => row.date === today)} nutritionGoals={data.nutritionGoals} onFood={() => setTab("food")} onMeal={() => {setQuickMeal(true);setTab("food");}}
          onStart={openWorkout} onPlans={() => setTab("plans")} onHistory={() => setTab("history")} onRegularity={() => setTab("regularity")} onBody={() => setTab("body")} onWater={changeWater}
          />}
        {tab === "plans" && (
          <>
            <div className="page-heading">
              <h1>Moje plany</h1>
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
                    <div className="plan-card-heading"><h2>{planName(plan.name)}</h2><small>{planExercises.length} ćwiczeń{plan.rotation ? " · " + plan.rotation : ""}{plan.days ? " · " + plan.days : ""}</small></div>
                    <IconButton label="Edytuj plan" onClick={() => setPlanEditor(plan)}><Pencil size={17}/></IconButton>
                    <IconButton label="Opcje planu" onClick={() => setPlanOptions(plan)}><Ellipsis size={18}/></IconButton>
                  </div>
                  <button type="button" className="plan-exercises plan-preview-trigger" aria-label={"Podejrzyj plan " + plan.name} onClick={() => setPlanPreview(plan)}>
                    {planExercises.slice(0,3).map(id => <ExerciseThumb key={id} exercise={exercises.find(item => item.id === id)} decorative/>)}
                    {planExercises.length > 3 && <b>+{planExercises.length - 3}</b>}
                    {!planExercises.length && <span>Brak ćwiczeń</span>}<ChevronRight size={17}/>
                  </button>
                  {(last || plan.duration) && <p>{[plan.duration ? "Szac. " + plan.duration : "", last ? "Ostatnio " + displayDate(last.completedAt) : ""].filter(Boolean).join(" · ")}</p>}
                  {!plan.archived && <button
                    className="plan-start plan-start-lite"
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
                <h1>Baza ćwiczeń</h1>
              </div>
              <button
                className="round-add"
                aria-label="Dodaj własne ćwiczenie"
                onClick={() => { setExerciseError(""); setModal("exercise"); }}
              >
                <Plus size={20} />
              </button>
            </div>
            <ExerciseFilters exercises={exercises} filters={catalogFilters} onChange={(key,value) => catalogSetters[key](value)} searchLabel="Szukaj ćwiczenia" scopeLabel="Zakres katalogu" secondary
              extraFilters={<button type="button" className="catalog-density" aria-pressed={compactCatalog} onClick={() => setCompactCatalog(value => !value)}>Kompaktowa lista</button>}/>
            <ExerciseCatalogList exercises={filteredExercises} favourites={data.exerciseFavourites} toggleFavourite={toggleFavourite} compact={compactCatalog} onChoose={exercise => setModal("rest-"+exercise.id)}/>
          </>
        )}
        {tab === "workout" && activeSession && !currentExercise && <section className="card empty-session"><h1>Trening bez ćwiczeń</h1><p>Dodaj ćwiczenie z bazy lub zakończ sesję przez podsumowanie.</p><button type="button" className="primary-cta" onClick={() => setWorkoutPanel("add")}><Plus size={20} /> Dodaj inne ćwiczenie</button><button type="button" className="workout-menu-action" onClick={openFinishReview}>Zakończ trening</button></section>}
        {tab === "workout" && currentExercise && (
          <div className="workout-screen">

            <div className="session-progress-line">
              <div className="workout-progress" role="progressbar" aria-label="Wykonane serie względem celu" aria-valuetext={workoutProgress.sets + " / " + workoutProgress.target + " zaplanowanych serii"} aria-valuemin={0} aria-valuemax={workoutProgress.target} aria-valuenow={workoutProgress.sets}>
                <span style={{ width: `${workoutProgress.percent}%` }} />
              </div>
            </div>
            <div className={"lite-exercise" + (photoSize === "hidden" ? " is-photo-hidden" : photoSize === "large" ? " is-photo-large" : "")}>
            {photoSize !== "hidden" && <button type="button" className={`p2-photo-button session-photo ${photoSize === "large" ? "session-photo-large" : ""}`} aria-label="Powiększ zdjęcie ćwiczenia" onClick={() => setWorkoutPanel("photo")}><ExerciseThumb exercise={currentExercise} decorative eager/><Maximize2 size={17} className="session-photo-expand"/></button>}
            <div className="workout-heading session-heading">
              <h1>{currentExercise.name}</h1>
              <p><Dumbbell size={17}/> {currentSetGoal ?? "—"} × {currentExercise.reps}{currentExercise.repsMax ? `–${currentExercise.repsMax}` : ""} · przerwa {currentExercise.rest} s</p>
            <div className="workout-quick-actions session-tools">
              <button type="button" aria-label="Zamień" onClick={() => setWorkoutPanel("replace")}><RotateCcw size={19}/>{light && <span>Zamień</span>}</button>
              <button type="button" aria-label="Notatki" onClick={() => setWorkoutPanel("notes")}><StickyNote size={19}/>{light && <span>Notatka</span>}</button>
              {photoSize === "hidden" && <IconButton label="Powiększ zdjęcie ćwiczenia" onClick={() => setWorkoutPanel("photo")}><Maximize2 size={18}/></IconButton>}
              <IconButton label="Opcje ćwiczenia" onClick={() => setWorkoutPanel("exercise")}><Ellipsis size={20}/></IconButton>
            </div>
            </div></div>
            {skipOffer != null && currentExercise.id !== skipOffer && <div className="workout-skip-offer" role="status"><span>Pominięto: {activeSession.exercises.find(e => e.id === skipOffer)?.name}.</span><button type="button" onClick={undoSkipped}>Cofnij</button></div>}
            <PreviousWorkout key={currentExercise.id} session={previousExercise} matchingNumber={pendingSeries >= 0 && !currentExercise.skipped ? pendingSeries+1 : undefined} onHistory={() => setWorkoutPanel("strength")}/>
            <section className="current-exercise session-series" aria-label="Twoje serie">
              {currentExercise.skipped && <p className="session-skipped-banner" role="status">Ćwiczenie pominięte. Jego serie nie trafią do wyniku treningu.</p>}
              <ActiveSetEditor key={activeSession.id + ":" + currentExercise.id} exercise={currentExercise} targetSets={currentSetGoal} exerciseIndex={activeExerciseIndex} sessionId={activeSession.id} previous={previousExercise?.sets} history={exerciseSessions}
                onPersist={updateData} onConfirm={toggleSet} restModule={restSeconds > 0 ? <CompactRest session={activeSession} seconds={restSeconds} exerciseName={currentExercise.name} onAction={changeRest} onSettings={() => setWorkoutPanel("timer")} /> : null} />
            </section>

          </div>
        )}
        {tab === "history" && <WorkoutHistory key={authUser?.id || "local"} data={data} onPersist={updateData} summary={summary} onCloseSummary={() => setSummary(null)} onReport={openTrainingReport} summaryTotals={sessionTotals(summary)}
          recordItems={performanceItems} today={today} selectedWorkout={selectedHistory} onSelectionHandled={() => setSelectedHistory(null)} />}
        {tab === "stats" && <StrengthPage light={light} key={authUser?.id || "local"} exercises={exercises} workouts={workouts} favourites={data.exerciseFavourites} selected={statsExercise}
          histories={performanceHistories} recordItems={performanceItems} onSelect={setStatsExercise} onWorkout={openHistoryWorkout} onPhoto={setStrengthPhoto}/>}
        {tab === "muscles" && <MuscleMap key={authUser?.id || "local"} workouts={workouts} exercises={exercises}
          preferredModel={data.bodyProfile?.model} today={today} onExercise={openStrength} onEditExercise={openExerciseEditor}/>}
        {tab === "records" && <RecordCenter key={authUser?.id || "local"} items={performanceItems} today={today} onWorkout={openHistoryWorkout}/>}
        {tab === "settings" && <SettingsPage key={authUser?.id || "local"} data={data} user={authUser} cloud={Boolean(supabase)} syncStatus={syncStatus} syncConflict={syncConflict} onResolve={resolveConflict} conflictBackup={conflictBackup} onSync={retrySync} onSignOut={signOut} onPersist={updateData} onPreview={setThemePreview} onBack={() => setTab("home")} onProfile={() => setTab("body")} />}
        {tab === "body" && <MeasurementsPage key={authUser?.id || "local"} data={data} today={today} onPersist={updateData} owner={authUser?.id} records={performanceItems}/>}
        </>}
      </main>
      {bodySetupOpen && cloudHydrated && <BodySetupWizard key={authUser?.id || "local"} data={data} today={today} onPersist={updateData} onClose={() => setBodySetupOpen(false)}/>}
      {tab === "workout" && currentExercise && <WorkoutNavigation pending={pendingSeries >= 0 && !currentExercise.skipped} index={activeExerciseIndex} count={activeSession.exercises.length} onPrevious={() => setActiveExerciseIndex(value => value - 1)} onNext={() => setActiveExerciseIndex(value => value + 1)} onFinish={openFinishReview}/>}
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
        onToggle={() => { const now = Date.now(); const saved = changeSession(session => session.pausedAt != null ? resumeWorkoutClock(session, now) : pauseWorkoutClock(session, now)); if (saved) {setClockNow(now);enableRestSignal();} return saved; }}
        onRest={seconds => { const now = Date.now(); const saved = changeSession(session => ({ ...startSessionRest(session, seconds, currentExercise?.name || "Przerwa ręczna", now), manualRestSeconds: seconds })); if (saved) setClockNow(now); return saved; }}
        onRestAction={changeRest} onFinish={() => { setWorkoutPanel(null); openFinishReview(); }} />}
      {workoutPanel === "list" && activeSession && <WorkoutExerciseList session={activeSession} onSelect={setActiveExerciseIndex} onClose={() => setWorkoutPanel(null)}/>}
      {workoutPanel === "strength" && currentExercise && !strengthPhoto && <DialogSheet labelledBy="session-strength-title" onClose={() => setWorkoutPanel("history")}>
        <header className="sheet-header"><h2 id="session-strength-title">Historia i progres</h2><IconButton label="Wróć do historii" onClick={() => setWorkoutPanel("history")}><X size={20}/></IconButton></header>
        <div className="sheet-body"><StrengthDetail key={currentExercise.id} exercise={currentExercise} sessions={exerciseSessions} onPhoto={setStrengthPhoto} onWorkout={openHistoryWorkout}/></div>
      </DialogSheet>}
      {strengthPhoto && <ExercisePhotoViewer exercise={strengthPhoto} onClose={() => setStrengthPhoto(null)}/>}
      {workoutPanel === "history" && currentExercise && <ExerciseHistorySheet exercise={currentExercise} sessions={exerciseSessions} onClose={() => setWorkoutPanel(null)} onProgress={() => setWorkoutPanel("strength")} />}
      {workoutPanel === "notes" && currentExercise && <WorkoutNotes session={activeSession} exercise={currentExercise}
        libraryNote={data.exerciseNotes?.[currentExercise.id]} onPersist={updateData} onClose={() => setWorkoutPanel(null)}/>}
      {(modal === "recover-time" || modal === "correct-time") && activeSession && <DialogSheet labelledBy="recover-training-title" onClose={() => {if (modal === "recover-time") setTab("home");setModal(null);}}>
        <header className="sheet-header"><h2 id="recover-training-title">{modal === "recover-time" ? "Wrócić do rozpoczętego treningu?" : "Popraw czas treningu"}</h2><IconButton label="Zamknij" onClick={() => {if (modal === "recover-time") setTab("home");setModal(null);}}><X size={18}/></IconButton></header>
        <div className="sheet-body">
          <p>Dotychczasowy czas licznika {formatClock(elapsedWorkoutSeconds)}.</p>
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
        key={workoutPanel + activeSession.id + (currentExercise?.id ?? "empty")} mode={workoutPanel} favourites={data.exerciseFavourites} recent={recentExercises} workouts={workouts} session={activeSession} exercise={currentExercise || { name: "", sets: [], reps: 10, rest: 90 }} exercises={exercises}
        onClose={() => setWorkoutPanel(null)} onApply={(selected, values, confirmed) => changeSession(session =>
          workoutPanel === "add" ? addSessionExercise(session, selected, values, workouts) : workoutPanel === "replace" ? replaceSessionExercise(session, activeExerciseIndex, selected, values, confirmed, workouts) : editSessionTargets(session, activeExerciseIndex, values))} />}
      {workoutPanel === "exercise" && currentExercise && <SessionExerciseMenu exercise={currentExercise} session={activeSession}
        photoSize={photoSize} onPhotoSize={setSessionPhotoSize}
        onClose={() => setWorkoutPanel(null)} onAddSet={() => { if (addSet()) setWorkoutPanel(null); }} onMode={setWorkoutPanel}
        onSkip={() => setExerciseSkipped(!currentExercise.skipped)} onRemove={confirmed => { const saved = changeSession(session => removeSessionExercise(session, activeExerciseIndex, confirmed)); if (saved) setWorkoutPanel(null); return saved; }}
        onJump={() => setWorkoutPanel("list")} onCollapse={() => { setWorkoutPanel(null); setTab("home"); }}
        onFinish={() => { setWorkoutPanel(null); openFinishReview(); }} />}
      {modal === "finish" && activeSession && <DialogSheet labelledBy="finish-title" onClose={() => setModal(null)} className="finish-review">
        <header className="sheet-header"><h2 id="finish-title">Zakończyć trening?</h2><IconButton label="Wróć do treningu" onClick={() => setModal(null)}><X size={18} /></IconButton></header>
        <div className="sheet-body">
          <div className="finish-counts"><div><b data-testid="finish-set-count">{totals.sets}</b><span>zatwierdzonych serii</span></div><div><b data-testid="finish-rep-count">{totals.reps}</b><span>powtórzeń</span></div><div><b data-testid="finish-volume">{displayNumber(totals.volume)} kg</b><span>objętość obciążenia</span></div></div>
          {elapsedWorkoutSeconds > MAX_WORKOUT_SECONDS && <div className="sheet-hint"><p>Czas do weryfikacji. Zapisany czas nie wejdzie do średniej do chwili korekty.</p>
            <button type="button" onClick={() => { setReviewMinutes(""); setFinishError(""); setModal("correct-time"); }}>Popraw czas</button></div>}
          {activeSession.exercises.some(e => e.skipped) && <p className="sheet-hint">Pominięte ćwiczenia: {activeSession.exercises.filter(e => e.skipped).length}. Ich serie nie będą zapisane w wyniku.</p>}
          {workoutProgress.sets < workoutProgress.target && <p className="sheet-hint">Wykonano {workoutProgress.sets} / {workoutProgress.target} zaplanowanych serii. Możesz zapisać ten trening z wykonanymi seriami.</p>}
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
      {planPreview && <DialogSheet labelledBy="plan-preview-title" onClose={() => setPlanPreview(null)}>
        <header className="sheet-header"><h2 id="plan-preview-title">{planName(planPreview.name)}</h2><IconButton label="Zamknij plan" onClick={() => setPlanPreview(null)}><X size={20}/></IconButton></header>
        <div className="sheet-body plan-preview-list">{planPreview.exercises.map(id => {
          const exercise = exercises.find(item => item.id === id);
          if (!exercise) return null;
          const target = planPreview.targets?.[id] || exercise;
          return <div key={id}><ExerciseThumb exercise={exercise} decorative/><span><b>{exercise.name}</b><small>{target.sets} × {target.reps}{target.repsMax ? "–" + target.repsMax : ""} · przerwa {target.rest ?? 90} s</small></span></div>;
        })}{planPreview.exercises.length === 0 && <p className="empty-state">Brak ćwiczeń w planie.</p>}</div>
        {!planPreview.archived && <footer className="sheet-footer"><button type="button" className="primary-cta" onClick={() => {openWorkout(planPreview);setPlanPreview(null);}}>{activeSession ? "Wznów trening" : "Rozpocznij trening"}</button></footer>}
      </DialogSheet>}
      {planEditor && <PlanEditor key={planEditor.id} plan={planEditor} isNew={!plans.some(plan => plan.id === planEditor.id)} exercises={exercises} favourites={data.exerciseFavourites} recent={recentExercises} onPersist={updateData} onSaved={setActivePlan} onClose={() => setPlanEditor(null)} />}
      {importOpen && <PlanImport exercises={exercises} onClose={() => setImportOpen(false)} onSave={(plan, additions) => updateData(current => ({
        ...current, plans: [...current.plans,plan], exercises: [...current.exercises,...additions],
      }))}/>}
      {planOptions && <DialogSheet labelledBy="plan-menu-title" onClose={() => setPlanOptions(null)}>
        <header className="sheet-header"><h2 id="plan-menu-title">{planName(planOptions.name)}</h2><IconButton label="Zamknij" onClick={() => setPlanOptions(null)}><X size={18}/></IconButton></header>
        <div className="sheet-body">
          {[-1,1].map(offset => {
            const group = plans.filter(plan => Boolean(plan.archived) === Boolean(planOptions.archived));
            const position = group.findIndex(plan => plan.id === planOptions.id);
            return <button type="button" key={offset} className="secondary-cta" disabled={!group[position+offset]} onClick={() => { if (!movePlan(planOptions,offset)) setNotice("Nie zapisano kolejności planów."); }}>{offset < 0 ? "Przesuń plan wyżej" : "Przesuń plan niżej"}</button>;
          })}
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
            <div className="p2-grid"><label>Przerwa (sekundy)<input name="rest" type="number" inputMode="numeric" min="0" max="3600" required defaultValue={exerciseEditor.rest ?? 90}/></label>
            <label>Skok ciężaru (kg)<input name="weightStep" type="number" inputMode="decimal" min=".05" max="100" step="any" required defaultValue={exerciseEditor.weightStep ?? 2.5}/></label></div>
            <label>Stała notatka<textarea name="note" defaultValue={data.exerciseNotes?.[exerciseEditor.id] || ""}/></label>
            {!isBuiltInExercise(exerciseEditor.id) && <ExerciseMetadataFields value={exerciseEditor.trainingMetadata}/>}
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
          const history = exerciseHistory(workouts, exercise.id);
          const records = recordCatalog(workouts,[exercise],new Map([[String(exercise.id),history]]))[0];
          const previous = history[0];
          return (
            <DialogSheet labelledBy="catalog-detail-title" onClose={() => setModal(null)} className="catalog-detail-sheet">
              <header className="sheet-header"><h2 id="catalog-detail-title">{exercise.name}</h2><IconButton label="Zamknij" onClick={() => setModal(null)}><X size={20}/></IconButton></header>
              <div className="sheet-body">
                <button type="button" className="catalog-detail-photo" aria-label="Powiększ zdjęcie" onClick={() => {setDetailPhoto(exercise);setModal(null);}}><ExerciseVisual exercise={exercise}/><Maximize2 size={18}/></button>
                <section className="catalog-latest"><h3>Ostatnie wyniki</h3>{previous ? <><small>{displayDate(previous.date)}</small><SavedSeries session={previous}/></> : <p className="muted">Brak zapisanych treningów tego ćwiczenia.</p>}</section>
                <ExerciseRecords item={records} excerpt/>
                <button type="button" className="secondary-cta" onClick={() => openStrength(exercise.id)}>Historia i wykres <ChevronRight size={17}/></button>
                <div className="catalog-detail-actions"><button type="button" className="text-button" aria-pressed={favourite(exercise.id)} onClick={() => toggleFavourite(exercise.id)}>{favourite(exercise.id) ? "Zapisane w ulubionych" : "Dodaj do ulubionych"}</button>
                <button type="button" className="text-button" onClick={() => openExerciseEditor(exercise)}><Pencil size={16}/> Edytuj ćwiczenie i zdjęcie</button></div>
              </div>
              <footer className="sheet-footer"><button type="button" className="primary-cta" onClick={() => {setExerciseError("");setModal("attach-"+exercise.id);}}><Plus size={18}/> Dodaj do planu</button></footer>
            </DialogSheet>
          );
        })()}
      {typeof modal === "string" && modal.startsWith("attach-") && (() => {
        const exercise = exercises.find(item => String(item.id) === modal.slice(7));
        if (!exercise) return null;
        const options = availablePlans.filter(plan => !plan.exercises.some(id => String(id) === String(exercise.id)));
        const back = () => {setExerciseError("");setModal("rest-"+exercise.id);};
        return <DialogSheet labelledBy="attach-exercise-title" onClose={back} onSubmit={event => attachToPlan(event,exercise.id)} className="p2-form">
          <header className="sheet-header"><h2 id="attach-exercise-title">Dodaj do planu</h2><IconButton label="Wróć do szczegółów" onClick={back}><X size={20}/></IconButton></header>
          <div className="sheet-body">{options.length ? <label>Wybierz plan<select name="attachPlan" defaultValue="" required><option value="" disabled>Wybierz plan</option>{options.map(plan => <option value={plan.id} key={plan.id}>{planName(plan.name)}</option>)}</select></label> : <p>Brak aktywnych planów bez tego ćwiczenia.</p>}{exerciseError && <p className="form-error" role="alert">{exerciseError}</p>}</div>
          {options.length > 0 && <footer className="sheet-footer"><button className="primary-cta" type="submit">Dodaj do wybranego planu</button></footer>}
        </DialogSheet>;
      })()}
      {modal === "exercise" && <DialogSheet labelledBy="add-exercise-title" onClose={() => setModal(null)} onSubmit={addExercise} className="exercise-sheet">
        <header className="sheet-header"><h2 id="add-exercise-title">Dodaj ćwiczenie</h2><IconButton label="Zamknij" onClick={() => setModal(null)}><X size={18} /></IconButton></header>
        <div className="sheet-body">
          <label>Nazwa ćwiczenia<input value={newExercise.name} onChange={event => setNewExercise(current => ({ ...current, name: event.target.value }))} placeholder="np. Wznosy bokiem" required /></label>
          <label>Partia<select aria-label="Partia" value={newExercise.category} onChange={event => setNewExercise(current => ({ ...current, category: event.target.value }))}>{["Klatka", "Plecy", "Nogi", "Barki", "Biceps", "Triceps", "Brzuch"].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Sprzęt<select aria-label="Sprzęt" value={newExercise.equipment} onChange={event => setNewExercise(current => ({ ...current, equipment: event.target.value }))}>{["Hantle", "Sztanga", "Wyciąg", "Masa ciała", "Maszyna", "Suwnica Smitha"].map(item => <option key={item}>{item}</option>)}</select></label>
          <ExerciseMetadataFields/>
          <details className="catalog-own-tools"><summary>Własne ćwiczenia i uzupełnianie bazy</summary>
            {exercises.filter(item => !defaultData.exercises.some(entry => String(entry.id) === String(item.id))).map(exercise => <button key={exercise.id} type="button" className="secondary-cta" onClick={() => openExerciseEditor(exercise)}><Pencil size={16}/>{exercise.name}</button>)}
            <button type="button" className="secondary-cta" onClick={() => {
              const saved = setExercises(current => [...current,...defaultData.exercises.filter(item => !current.some(row => String(row.id) === String(item.id) || row.name === item.name))]);
              if (saved) {setExerciseError("");setNotice("Baza uzupełniona o brakujące ćwiczenia.");setModal(null);}
              else setExerciseError("Nie udało się uzupełnić bazy.");
            }}>Uzupełnij bazę ćwiczeń</button>
          </details>
          <ExercisePhotoField value={newExercise.customPhoto} onChange={customPhoto => setNewExercise(current => ({ ...current, customPhoto }))} onBusy={setPhotoBusy} />
          {exerciseError && <p className="form-error" role="alert">{exerciseError}</p>}
        </div>
        <footer className="sheet-footer"><button className="primary-cta" type="submit" disabled={photoBusy}><Plus size={18} />{photoBusy ? "Przygotowuję zdjęcie…" : "Dodaj do bazy"}</button></footer>
      </DialogSheet>}
    </div>
  );
}

