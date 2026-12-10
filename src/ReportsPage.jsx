import { useState } from "react";
import { Copy, Download, Share } from "lucide-react";
import { SectionNav } from "./SectionNav.jsx";
import { downloadText, reportData, reportMarkdown } from "./reports.js";
import { dateKey, planName } from "./training.js";

export function ReportsPage({ data, today, selectedWorkout }) {
  const [kind, setKind] = useState(selectedWorkout ? "workout" : "day");
  const [day, setDay] = useState(today);
  const [workoutId, setWorkoutId] = useState(selectedWorkout || data.workouts[0]?.id || "");
  const [final, setFinal] = useState(false);
  const [message, setMessage] = useState("");
  const result = reportData(data, { kind, day, workoutId, final });
  const markdown = reportMarkdown(result);
  const filename = `pakiernia-${kind}-${result.from}`;
  async function copy() {
    try { await navigator.clipboard.writeText(markdown); setMessage("Skopiowano raport."); }
    catch { setMessage("Zaznacz tekst podglądu, aby skopiować ręcznie."); }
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
      <button type="button" className="primary-cta" onClick={copy}><Copy size={18} /> Kopiuj raport do GPT</button>
      <div className="p2-grid p2-export"><button type="button" onClick={() => downloadText(markdown,`${filename}.md`,"text/markdown;charset=utf-8")}><Download size={17} /> Markdown</button>
        <button type="button" onClick={() => downloadText(JSON.stringify({version:1,...result},null,2),`${filename}.json`,"application/json")}><Download size={17}/> JSON</button></div>
      {navigator.share && <button className="secondary-cta" type="button" onClick={share}><Share size={17}/> Udostępnij raport</button>}
      {message && <p role="status">{message}</p>}
    </section>
    <h2>Podgląd raportu</h2><pre className="p2-card p2-report" tabIndex={0}>{markdown}</pre>
  </>;
}
