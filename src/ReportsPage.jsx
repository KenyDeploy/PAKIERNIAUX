import { useMemo, useState } from "react";
import { Activity, Copy, Download, Dumbbell, Ruler, Share, Utensils } from "lucide-react";
import { SectionNav } from "./SectionNav.jsx";
import { downloadText, reportData, reportMarkdown } from "./reports.js";
import { historySetLabel } from "./exerciseHistory.js";
import { foodFormat } from "./nutrition.js";
import { dateKey, planName } from "./training.js";

export function ReportsPage({ data, today, selectedWorkout }) {
  const [kind, setKind] = useState(selectedWorkout ? "workout" : "day");
  const [day, setDay] = useState(today);
  const [workoutId, setWorkoutId] = useState(selectedWorkout || data.workouts[0]?.id || "");
  const [final, setFinal] = useState(false);
  const [message, setMessage] = useState("");
  const [showText, setShowText] = useState(false);
  const result = useMemo(() => reportData(data,{ kind,day,workoutId,final }),[data,kind,day,workoutId,final]);
  const markdown = useMemo(() => reportMarkdown(result),[result]);
  const setCount = result.sessions.reduce((total,row) => total + row.exercises.reduce((count,exercise) => count + exercise.sets.length,0),0);
  const filename = `pakiernia-${kind}-${result.from}`;
  async function copy() {
    try { await navigator.clipboard.writeText(markdown); setMessage("Skopiowano raport."); }
    catch { setShowText(true); setMessage("Zaznacz tekst podglądu, aby skopiować ręcznie."); }
  }
  async function share() {
    try { await navigator.share({ title: result.title, text: markdown }); }
    catch (error) { if (error.name !== "AbortError") setMessage("Udostępnienie nie powiodło się. Możesz skopiować raport."); }
  }
  return <>
    <div className="page-heading"><h1>Raporty</h1></div>
    <SectionNav label="Okres raportu" options={[["workout","Trening"],["day","Dzień"],["week","Tydzień"],["month","Miesiąc"]]} value={kind}
      onChange={value => { setMessage(""); setKind(value); }} />
    <section className="p2-card p2-report-hero">
      <h2>{result.title}</h2>
      {kind === "workout" ? <label>Sesja<select value={workoutId} onChange={event => setWorkoutId(event.target.value)}>
        {!data.workouts.length && <option value="">Brak sesji</option>}
        {data.workouts.map(row => <option key={row.id} value={row.id}>{dateKey(row.completedAt)} · {planName(row.plan?.name)}</option>)}
      </select></label> : <label>Data okresu<input type="date" value={day} onChange={event => { if (event.target.value) setDay(event.target.value); }} /></label>}
      {kind === "day" && <SectionNav label="Stan raportu" options={[[false,"Częściowy"],[true,"Końcowy"]]} value={final} onChange={setFinal}/>}
    </section>
    <section className="s2-card report-summary"><header><Activity size={20}/><div><h2>Podsumowanie</h2><small>{result.from === result.to ? result.from : result.from + " – " + result.to}</small></div></header>
      <div className="report-summaries"><article><Dumbbell size={19}/><div><h3>Trening</h3><p>{result.sessions.length ? result.sessions.length + " sesji · " + setCount + " serii" : "Brak zapisanych sesji"}</p>{result.sessions.slice(0,3).map(session => <details key={session.id}><summary>{session.plan} · {session.duration}</summary>{session.exercises.map(exercise => <p key={exercise.id}>{exercise.name} · {exercise.sets.map(historySetLabel).join(" / ")}</p>)}</details>)}</div></article>
      <article><Utensils size={19}/><div><h3>Jedzenie</h3><p>{result.meals.length ? foodFormat(result.nutrition.kcal.value) + " kcal · " + result.meals.length + " wpisów" : "Brak posiłków"}</p>{result.meals.length > 0 && <small>B {foodFormat(result.nutrition.protein.value)} g · W {foodFormat(result.nutrition.carbs.value)} g · T {foodFormat(result.nutrition.fat.value)} g</small>}</div></article>
      <article><Ruler size={19}/><div><h3>Pomiary</h3><p>{result.measured.length ? result.measured.at(-1).metrics.slice(0,3).map(metric => metric.label + " " + foodFormat(metric.value) + " " + metric.unit).join(" · ") : "Brak pomiarów w okresie"}</p></div></article></div>
    </section>
    <section className="p2-report-actions"><h2>METAMORFOZA</h2><p className="muted">Skopiuj pełny raport i wklej go w projekcie ChatGPT.</p><button type="button" className="primary-cta" onClick={copy}><Copy size={18} /> Kopiuj raport</button>
      <details className="lite-export"><summary>Eksport i udostępnianie</summary><div className="p2-grid p2-export"><button type="button" onClick={() => downloadText(markdown,`${filename}.md`,"text/markdown;charset=utf-8")}><Download size={17} /> Markdown</button>
        <button type="button" onClick={() => downloadText(JSON.stringify({version:1,...result},null,2),`${filename}.json`,"application/json")}><Download size={17}/> JSON</button></div>
      {navigator.share && <button className="secondary-cta" type="button" onClick={share}><Share size={17}/> Udostępnij raport</button>}</details>
      {message && <p role="status">{message}</p>}
    </section>
    <details className="s2-card report-text" open={showText} onToggle={event => setShowText(event.currentTarget.open)}><summary>Pokaż treść raportu</summary><pre className="p2-report" tabIndex={0}>{markdown}</pre></details>
  </>;
}
