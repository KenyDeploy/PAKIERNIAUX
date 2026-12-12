import { useMemo, useState } from "react";
import { Scale } from "lucide-react";
import { rangeOptions, rangeStart } from "./exerciseMetadata.js";
import { bodyPeriod } from "./bodyPerformance.js";
import { resultNumber } from "./performanceRecords.js";
import { SectionNav } from "./SectionNav.jsx";
import { TrendChart } from "./Visuals.jsx";

const mainMetrics = new Set(["weight","waist","chest","biceps","bicepsLeft","bicepsRight"]);
const dateLabel = day => new Date(`${day}T12:00:00`).toLocaleDateString("pl-PL");
const signed = value => (value > 0 ? "+" : value < 0 ? "−" : "") + resultNumber(Math.abs(value));
function Metric({ metric }) {
  return <li><div><b>{metric.label}</b><small>{metric.change != null
    ? `${dateLabel(metric.since.day)} → ${dateLabel(metric.recent.day)}`
    : `Ostatni pomiar · ${dateLabel(metric.latest.day)}`}</small></div>
    <div><b>{metric.change != null ? `${signed(metric.change)} ${metric.unit}` : "—"}</b><small>{resultNumber(metric.latest.value)} {metric.unit}</small></div></li>;
}
export function BodyPerformance({ data, today, records }) {
  const [range,setRange] = useState("30");
  const { measures, weightPoints, nutrition, workoutCount, records: gained } = useMemo(() =>
    bodyPeriod(data,rangeStart(range,today),today,records),[data,range,today,records]);
  const weight = measures.find(metric => metric.key === "weight");
  return <section className="performance-panel body-performance" aria-labelledby="body-performance-title">
    <h2 id="body-performance-title"><Scale size={19}/> Analiza sylwetki</h2>
    <SectionNav label="Okres analizy sylwetki" options={rangeOptions.slice(1)} value={range} onChange={setRange}/>
    <dl className="performance-metrics"><div><dt>Ostatnia masa</dt><dd>{weight ? `${resultNumber(weight.latest.value)} kg` : "—"}</dd></div>
      <div><dt>Treningi</dt><dd>{workoutCount}</dd></div><div><dt>Nowe rekordy</dt><dd>{gained.length}</dd></div></dl>
    {weightPoints.length > 1 ? <><TrendChart key={range} points={weightPoints} unit="kg" name="Trend masy ciała"/>
      {weightPoints.some(point => point.average != null) && <p className="muted">Linia przerywana · średnia z pomiarów z ostatnich 7 dni (minimum 2 pomiary).</p>}</>
      : <p className="empty-state">{weightPoints.length
        ? `${weightPoints[0].date} · ${resultNumber(weightPoints[0].value)} kg`
        : "W tym okresie nie zapisano masy ciała."}</p>}
    {!!measures.length && <><h3>Zmiany pomiarów</h3><ul className="performance-measure-list">{measures.filter(metric => mainMetrics.has(metric.key)).map(metric => <Metric key={metric.key} metric={metric}/>)}</ul>
      {measures.some(metric => !mainMetrics.has(metric.key)) && <details className="performance-details"><summary>Pozostałe pomiary</summary>
        <ul className="performance-measure-list">{measures.filter(metric => !mainMetrics.has(metric.key)).map(metric => <Metric key={metric.key} metric={metric}/>)}</ul></details>}</>}
    <details className="performance-details"><summary>Średnie żywienie</summary>
      {nutrition[0].mealDays ? <><ul className="performance-measure-list">{nutrition.map(item => <li key={item.key}><div><b>{item.label}</b>
        <small>Dni z wartością · {item.known} z {item.mealDays}. Kompletne · {item.complete}</small></div><b>{item.average == null ? "—" : `${resultNumber(item.average)} ${item.unit}`}</b></li>)}</ul>
        <p className="muted">Średnia z dostępnych wpisów. Dzień jest kompletny, jeśli wszystkie zapisane posiłki zawierają daną wartość.</p></> : <p className="empty-state">Brak wpisów żywieniowych w tym okresie.</p>}</details>
  </section>;
}
