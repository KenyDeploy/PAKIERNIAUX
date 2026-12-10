import { useEffect, useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Copy, Download, FileText, MoreHorizontal, Plus } from "lucide-react";
import { allBodyMetrics, bodyState, compareBodyStates } from "../src/bodyMeasurements.js";
import { BodyModelView } from "../src/BodyModelView.jsx";
import { exerciseHistory } from "../src/exerciseHistory.js";
import { SmoothChart } from "../src/SmoothChart.jsx";
import { dateKey, number } from "../src/training.js";
import { dateLabel, demoDay, fmt, library, mealsFixture } from "./demo.js";
import { IconButton, Meter, RowLink, Segments, Sheet } from "./ui.jsx";

const nutrients = [["b", "Białko"], ["w", "Węglowodany"], ["t", "Tłuszcze"]];
const fields = [["kcal", "Kalorie (kcal)"], ...nutrients.map(([key, title]) => [key, `${title} (g)`])];
const shots = [["front", "Przód"], ["side", "Bok"], ["back", "Tył"]];
const reportOptions = [["workout", "Trening"], ["day", "Dzień"], ["week", "Tydzień"], ["month", "Miesiąc"]];
const shiftDay = (day, offset) => {
  const value = new Date(`${day}T12:00:00`);
  value.setDate(value.getDate() + offset);
  return dateKey(value);
};
function total(meals, key) {
  const known = meals.filter(meal => meal[key] != null);
  return { value: known.length ? known.reduce((sum, meal) => sum + meal[key], 0) : null, incomplete: known.length < meals.length };
}
const optionalNumber = value => String(value ?? "").trim() ? number(value) : null;

export function Nutrition({ title = "Żywienie dzisiaj", meals, goals, action }) {
  const kcal = total(meals, "kcal");
  return <section className="panel nutrition">
    <header className="row"><h2>{title}</h2>{action}</header>
    <div className="calories"><strong>{fmt(kcal.value)}</strong><small> / {fmt(goals.kcal)} kcal</small></div>
    <Meter label="Bilans kalorii" value={kcal.value ?? 0} max={goals.kcal} />
    <div className="grid-three macros">{nutrients.map(([id, name]) => {
      const { value, incomplete } = total(meals, id);
      return <div key={id}><small>{name}</small><b>{fmt(value)}{value != null && " g"}</b><Meter label={name} value={value ?? 0} max={goals[id]} />
        <small>{incomplete ? "Dane niepełne" : `/ ${fmt(goals[id])} g`}</small></div>;
    })}</div>
    {kcal.incomplete && <p className="quiet">Część posiłków bez kalorii</p>}
  </section>;
}

function MealForm({ initial, onSave, onClose }) {
  return <Sheet title={initial?.name ? "Edytuj posiłek" : "Dodaj posiłek"} onClose={onClose}>
    <form onSubmit={event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      const entry = Object.fromEntries(fields.map(([key]) => [key, optionalNumber(values.get(key))]));
      if (!String(values.get("name")).trim() || (entry.kcal == null && nutrients.every(([key]) => entry[key] == null))) return;
      onSave({ ...initial, ...entry, name: String(values.get("name")).trim(), time: values.get("time"), note: values.get("note"), id: initial?.id || crypto.randomUUID() });
    }}>
      <label className="field">Nazwa posiłku<input name="name" required defaultValue={initial?.name} /></label>
      {fields.map(([id, title]) => <label className="field" key={id}>{title}<input type="number" step="any" min="0" name={id} defaultValue={initial?.[id]} /></label>)}
      <label className="field">Godzina<input name="time" type="time" defaultValue={initial?.time || "12:00"} /></label>
      <label className="field">Notatka<textarea name="note" defaultValue={initial?.note} /></label>
      <button className="primary full">Zapisz posiłek</button>
    </form>
  </Sheet>;
}

export function Food({ meals, setMeals, goals, setGoals, newMeal, setNewMeal }) {
  const [day, setDay] = useState(demoDay);
  const [section, setSection] = useState("journal");
  const [editing, setEditing] = useState(null);
  const [options, setOptions] = useState(null);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [favourites, setFavourites] = useState(mealsFixture);
  const [portion, setPortion] = useState(null);
  const [ratio, setRatio] = useState("1");
  const daily = meals[day] || [];
  function save(entry) {
    setMeals(current => ({ ...current, [day]: daily.some(item => item.id === entry.id) ? daily.map(item => item.id === entry.id ? entry : item) : [...daily, entry] }));
    setNewMeal(false); setEditing(null); setCopyOpen(false); setPortion(null); setSection("journal");
  }
  const scaled = portion && Object.fromEntries(fields.map(([key]) => [key, portion[key] == null ? null : portion[key] * number(ratio)]));
  return <>
    <div className="row page-heading"><h1>Jedzenie</h1><button type="button" onClick={() => setGoalsOpen(true)}>Cele</button></div>
    <div className="row date-switch"><IconButton icon={ChevronLeft} label="Poprzedni dzień" onClick={() => setDay(shiftDay(day, -1))} />
      <b>{dateLabel(day)} {day === demoDay && <small> · dziś</small>}</b>
      <IconButton icon={ChevronRight} label="Następny dzień" onClick={() => setDay(shiftDay(day, 1))} /></div>
    <Segments label="Widoki żywienia" options={[["journal", "Dziennik"], ["favourites", "Ulubione"]]} value={section} onChange={setSection} />
    <Nutrition title="Bilans dnia" meals={daily} goals={goals} />
    {section === "journal" ? <>
      <button type="button" className="primary full" onClick={() => setNewMeal(true)}><Plus size={19} /> Dodaj posiłek</button>
      <header className="row section-heading"><h2>Posiłki</h2><button type="button" className="text-button" onClick={() => setCopyOpen(true)}>Kopiuj wcześniejszy</button></header>
      <div className="panel list">{daily.length ? daily.map(meal => <div className="row line-item" key={meal.id}>
        <div className="grow"><small>{meal.time}</small><b>{meal.name}</b><small>B {fmt(meal.b)} · W {fmt(meal.w)} · T {fmt(meal.t)} g</small></div>
        <b>{fmt(meal.kcal)} kcal</b><IconButton icon={MoreHorizontal} label={`Opcje: ${meal.name}`} onClick={() => setOptions(meal)} />
      </div>) : <p>Brak posiłków w tym dniu.</p>}</div>
    </> : <>
      <header className="row section-heading"><h2>Ulubione posiłki</h2></header>
      <div className="panel list">{favourites.map(meal => <div className="row line-item" key={meal.id}><div className="grow"><b>{meal.name}</b><small>{fmt(meal.kcal)} kcal · porcja bazowa</small></div>
        <IconButton icon={Plus} label={`Dodaj porcję: ${meal.name}`} onClick={() => { setPortion(meal); setRatio("1"); }} /></div>)}</div>
    </>}
    {(newMeal || editing) && <MealForm initial={editing} onSave={save} onClose={() => { setNewMeal(false); setEditing(null); }} />}
    {options && <Sheet title={options.name} onClose={() => setOptions(null)}>
      <button type="button" className="full" onClick={() => { setEditing(options); setOptions(null); }}>Edytuj posiłek</button>
      <button type="button" className="full" onClick={() => { setFavourites(items => items.some(item => item.id === options.id) ? items : [...items, options]); setOptions(null); }}>Dodaj do ulubionych</button>
      <button type="button" className="full danger" onClick={() => { setMeals({ ...meals, [day]: daily.filter(item => item.id !== options.id) }); setOptions(null); }}>Usuń posiłek</button>
    </Sheet>}
    {copyOpen && <Sheet title="Kopiuj posiłek" onClose={() => setCopyOpen(false)}>
      {Object.entries(meals).filter(([date]) => date < day).flatMap(([date, entries]) => entries.map(meal => <RowLink key={`${date}-${meal.id}`} onClick={() => save({ ...meal, id: crypto.randomUUID() })}><span>{meal.name}<small>{dateLabel(date)}</small></span></RowLink>))}
      {!Object.entries(meals).some(([date, entries]) => date < day && entries.length) && <p>Brak posiłków z wcześniejszych dni.</p>}
    </Sheet>}
    {portion && <Sheet title={portion.name} onClose={() => setPortion(null)}>
      <label className="field">Liczba porcji<input inputMode="decimal" value={ratio} onChange={event => setRatio(event.target.value)} /></label>
      <Segments label="Typowe porcje" options={["0,5", "1", "1,5", "2"].map(value => [value, value])} value={ratio} onChange={setRatio} />
      {number(ratio) > 0 && <div className="panel"><div className="big">{fmt(scaled.kcal)} kcal</div><p>{nutrients.map(([id, name]) => `${name} ${fmt(scaled[id])} g`).join(" · ")}</p></div>}
      <button type="button" className="primary full" disabled={!Number.isFinite(number(ratio)) || number(ratio) <= 0}
        onClick={() => save({ ...portion, ...scaled, id: crypto.randomUUID() })}>Dodaj do dziennika</button>
    </Sheet>}
    {goalsOpen && <Sheet title="Cele żywieniowe" onClose={() => setGoalsOpen(false)}>
      <form onSubmit={event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        setGoals(Object.fromEntries(fields.map(([key]) => [key, Number(values.get(key))]))); setGoalsOpen(false);
      }}>{fields.map(([key, title]) => <label className="field" key={key}>{title}<input name={key} type="number" min="1" defaultValue={goals[key]} required /></label>)}
        <button className="primary full">Zapisz cele</button></form>
    </Sheet>}
  </>;
}

function Strength({ workouts }) {
  const [exercise, setExercise] = useState(1);
  const [metric, setMetric] = useState("weight");
  const [range, setRange] = useState("90");
  const points = exerciseHistory(workouts, exercise).reverse().filter(row => range === "all" || dateKey(row.date) >= shiftDay(demoDay, -Number(range))).map(row => {
    const weights = row.sets.filter(set => set.weight != null).map(set => set.weight);
    return { time: row.date, date: dateLabel(dateKey(row.date)), value: metric === "reps" ? Math.max(...row.sets.map(set => set.reps)) : !weights.length ? null : metric === "volume" ? row.volume : Math.max(...weights) };
  });
  const unit = metric === "reps" ? "powt." : "kg";
  return <>
    <label className="field">Ćwiczenie<select value={exercise} onChange={event => setExercise(Number(event.target.value))}>{library.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <Segments label="Metryka siły" options={[["weight", "Ciężar"], ["reps", "Powt."], ["volume", "Objętość"]]} value={metric} onChange={setMetric} />
    <section className="panel"><small>Ostatni wynik</small><p className="big accent">{fmt(points.at(-1)?.value)} {unit}</p>
      {points.length > 1 ? <SmoothChart points={points} unit={unit} name="Wyniki ćwiczenia" /> : <p>{points.length ? "Jeden zapis w wybranym okresie." : "Brak wyników w tym okresie."}</p>}
      <Segments label="Okres wykresu" options={[["7", "7 dni"], ["30", "30 dni"], ["90", "90 dni"], ["all", "Całość"]]} value={range} onChange={setRange} />
    </section>
  </>;
}

function ComparisonPhotos() {
  const [angle, setAngle] = useState("front");
  const [open, setOpen] = useState(false);
  const [dates, setDates] = useState(["2026-12-03", demoDay]);
  const [photos, setPhotos] = useState({});
  const urls = useRef([]);
  useEffect(() => () => urls.current.forEach(url => URL.revokeObjectURL(url)), []);
  const availableDates = [...new Set(["2026-12-03", demoDay, ...Object.keys(photos)])].sort();
  return <>
    <header className="row section-heading"><h2>Porównanie zdjęć</h2><IconButton icon={Camera} label="Dodaj zdjęcia progresu" onClick={() => setOpen(true)} /></header>
    <Segments label="Ujęcie zdjęcia" options={shots} value={angle} onChange={setAngle} />
    <div className="grid-two comparison">{dates.map((day, index) => <div key={index}>
      <label className="field">{index === 0 ? "Data odniesienia" : "Data porównania"}<select value={day} onChange={event => setDates(dates.map((item, i) => i === index ? event.target.value : item))}>{availableDates.map(date => <option key={date} value={date}>{dateLabel(date)}</option>)}</select></label>
      <div className="comparison-photo">{photos[day]?.[angle] ? <img src={photos[day][angle]} alt={`${dateLabel(day)} · ${shots.find(([key]) => key === angle)[1]}`} />
        : <><Camera size={24} /><span>Brak zdjęcia</span></>}</div>
    </div>)}</div>
    <p className="quiet">Wybierz przykładowe zdjęcia z urządzenia. Pliki są widoczne tylko w tej sesji podglądu.</p>
    {open && <Sheet title="Dodaj zdjęcia progresu" onClose={() => setOpen(false)}>
      <form onSubmit={event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const day = values.get("day");
        const images = Object.fromEntries(shots.flatMap(([key]) => {
          const file = values.get(key);
          if (!file?.size || !file.type.startsWith("image/")) return [];
          const url = URL.createObjectURL(file); urls.current.push(url); return [[key, url]];
        }));
        if (!Object.keys(images).length) return;
        setPhotos({ ...photos, [day]: { ...photos[day], ...images } }); setDates([dates[0], day]); setOpen(false);
      }}>
        <label className="field">Data zdjęć<input name="day" type="date" defaultValue={demoDay} required /></label>
        {shots.map(([key, label]) => <label className="field" key={key}>{label}<input type="file" name={key} accept="image/*" /></label>)}
        <button className="primary full">Dodaj do porównania</button>
      </form>
    </Sheet>}
  </>;
}

function Measurements({ section, measurements, setMeasurements }) {
  const [selected, setSelected] = useState(null);
  const [model, setModel] = useState("male");
  const [side, setSide] = useState("front");
  const [form, setForm] = useState(null);
  const [from, setFrom] = useState(measurements.at(-1)?.date);
  const latest = bodyState(measurements, demoDay);
  const comparison = compareBodyStates(bodyState(measurements, from), latest);
  const data = selected && allBodyMetrics.find(metric => metric.key === selected);
  const series = data ? measurements.filter(row => row[data.key] != null).map(row => ({ time: new Date(row.date).getTime(), date: dateLabel(row.date), value: row[data.key] })).sort((a, b) => a.time - b.time) : [];
  if (section === "photos") return <ComparisonPhotos />;
  return <>
    {section === "model" ? <>
      <Segments label="Ilustracja sylwetki" options={[["male", "Męska"], ["female", "Kobieca"], ["neutral", "Neutralna"]]} value={model} onChange={setModel} />
      <Segments label="Widok modelu" options={[["front", "Przód"], ["back", "Tył"]]} value={side} onChange={setSide} />
      <div className="panel model"><BodyModelView model={model} view={side} state={latest} comparison={comparison} selected={selected} onSelect={setSelected} /></div>
    </> : <>
      <div className="grid-two"><button type="button" className="primary" onClick={() => setForm("all")}>+ Dodaj pomiary</button><button type="button" onClick={() => setForm("weight")}>+ Sama waga</button></div>
      <div className="grid-two measurement-summary">{comparison.filter(item => ["weight", "waist"].includes(item.key)).map(item =>
        <div className="panel" key={item.key}><small>{item.label}</small><b className="big">{fmt(item.after)} {item.unit}</b><small>{fmt(item.delta)} {item.unit} od porównania</small></div>)}</div>
      <section className="panel measure-list">
        <label className="field">Porównaj z<select value={from} onChange={event => setFrom(event.target.value)}>{[...new Set(measurements.map(item => item.date))].sort().map(date => <option key={date} value={date}>{dateLabel(date)}</option>)}</select></label>
        <div className="measurement-row table-label"><small>Pomiar</small><small>Aktualnie</small><small>Zmiana</small></div>
        {comparison.filter(item => item.after != null || !["biceps", "thigh"].includes(item.key)).map(item =>
          <button type="button" className="measurement-row" key={item.key} onClick={() => setSelected(item.key)}><span>{item.label}</span>
            <b>{fmt(item.after)}{item.after != null && ` ${item.unit}`}</b><small>{item.delta > 0 ? "+" : ""}{fmt(item.delta)}</small></button>)}
      </section>
    </>}
    {data && <Sheet title={data.label} onClose={() => setSelected(null)}><SmoothChart points={series} unit={data.unit} name={data.label} /></Sheet>}
    {form && <Sheet title={form === "weight" ? "Zapisz wagę" : "Dodaj pomiary"} onClose={() => setForm(null)}>
      <form onSubmit={event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const row = Object.fromEntries(allBodyMetrics.flatMap(({ key }) => values.get(key) ? [[key, Number(values.get(key))]] : []));
        if (!Object.keys(row).length) return;
        setMeasurements([{ ...row, date: values.get("date"), id: crypto.randomUUID() }, ...measurements].sort((a, b) => b.date.localeCompare(a.date)));
        setForm(null);
      }}><label className="field">Data<input name="date" type="date" defaultValue={demoDay} required /></label>
        {allBodyMetrics.filter(item => form === "weight" ? item.key === "weight" : !["biceps", "thigh"].includes(item.key)).map(item =>
          <label className="field" key={item.key}>{item.label} ({item.unit})<input name={item.key} type="number" step=".1" min={item.key === "bodyFat" ? 0 : .1} max={item.key === "bodyFat" ? 100 : undefined} /></label>)}
        <button className="primary full">Zapisz pomiar</button>
      </form>
    </Sheet>}
  </>;
}

export function Progress({ tab, setTab, section, setSection, measurements, setMeasurements, workouts, attendance, weeklyCount, weeklyGoal, water, onWater }) {
  return <>
    <div className="page-heading"><h1>Progres</h1></div>
    <Segments label="Widoki progresu" options={[["strength", "Siła"], ["body", "Sylwetka"], ["regular", "Regularność"]]} value={tab} onChange={setTab} />
    {tab === "strength" && <Strength workouts={workouts} />}
    {tab === "body" && <>
      <Segments label="Widoki sylwetki" options={[["measurements", "Pomiary"], ["photos", "Zdjęcia"], ["model", "Model"]]} value={section} onChange={setSection} />
      <Measurements section={section} measurements={measurements} setMeasurements={setMeasurements} />
    </>}
    {tab === "regular" && <>
      <section className="panel"><header className="row"><h2>Cel tygodniowy</h2><b className="accent">{weeklyCount} / {weeklyGoal}</b></header>
        <Meter label="Cel tygodniowy" value={weeklyCount} max={weeklyGoal} /></section>
      <section className="panel"><h2>Grudzień 2026</h2><div className="week-tiles">{Array.from({ length: 31 }, (_, i) => {
        const date = `2026-12-${String(i + 1).padStart(2, "0")}`;
        return <b key={date} className={attendance.manualDays.includes(date) ? "manual" : attendance.dates.includes(date) ? "done" : ""}>{i + 1}</b>;
      })}</div></section>
      <section className="panel"><h2>Osiągnięcia</h2><p>Poziom 2 · 495 XP</p><p>Pierwszy trening · Regularność</p></section>
      <section className="panel row"><span>Nawodnienie <b>{fmt(water)} l</b></span><button type="button" onClick={onWater}>+ 250 ml</button></section>
    </>}
  </>;
}

export function Reports({ kind, onKind, workouts, meals, measurements }) {
  const [final, setFinal] = useState(false);
  const [copied, setCopied] = useState("");
  const title = { workout: "Raport treningowy", day: "Raport dzienny", week: "Raport tygodniowy", month: "Raport miesięczny" }[kind];
  const start = kind === "week" ? shiftDay(demoDay, -6) : kind === "month" ? `${demoDay.slice(0, 7)}-01` : demoDay;
  const days = Object.entries(meals).filter(([date, entries]) => date >= start && date <= demoDay && entries.length);
  const results = kind === "workout" ? workouts.slice(0, 1) : workouts.filter(workout => dateKey(workout.completedAt) >= start && dateKey(workout.completedAt) <= demoDay);
  const report = [
    `# ${title}${kind === "day" ? final ? " (końcowy)" : " (częściowy)" : ""}`,
    kind === "workout" && results[0] ? dateKey(results[0].completedAt) : `${start}${start !== demoDay ? ` – ${demoDay}` : ""}`,
    "", "## Trening", ...results.flatMap(workout => [
      `${dateKey(workout.completedAt)} · ${workout.plan.name} · ${workout.durationSeconds > 21600 ? "Czas do weryfikacji" : `${fmt(Math.round(workout.durationSeconds / 60))} min`}`,
      ...workout.exercises.map(exercise => `- ${exercise.name}: ${exercise.sets.map(set => `${fmt(set.weight)} kg × ${set.reps}`).join(" / ")}${exercise.note ? ` · ${exercise.note}` : ""}`), ...(workout.note ? [workout.note] : []),
    ]), ...(!results.length ? ["Brak sesji w tym okresie."] : []),
    "", "## Żywienie", `Dni z wpisami: ${days.length}`, ...days.flatMap(([date, items]) => [
      `${date} · ${fmt(total(items, "kcal").value)} kcal`,
      ...items.map(item => `- ${item.name}: ${fmt(item.kcal)} kcal · B ${fmt(item.b)} · W ${fmt(item.w)} · T ${fmt(item.t)} g`),
      ...(fields.some(([key]) => total(items, key).incomplete) ? ["Dane żywieniowe są niepełne."] : []),
    ]),
    "", "## Pomiary", ...measurements.slice(0, 1).map(item => `${item.date} · waga ${fmt(item.weight)} kg · talia ${fmt(item.waist)} cm`),
  ].join("\n");
  async function copy() {
    try { await navigator.clipboard.writeText(report); setCopied("Skopiowano raport."); }
    catch { setCopied("Zaznacz tekst raportu, aby skopiować ręcznie."); }
  }
  function download(json) {
    const url = URL.createObjectURL(new Blob([json ? JSON.stringify({ demo: true, kind, final, start, end: demoDay, report }, null, 2) : report],
      { type: json ? "application/json" : "text/markdown" }));
    const link = document.createElement("a"); link.href = url; link.download = `pakiernia-demo.${json ? "json" : "md"}`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <div className="page-heading"><h1>Raporty</h1></div>
    <Segments label="Okres raportu" options={reportOptions} value={kind} onChange={value => { setCopied(""); onKind(value); }} />
    <section className="panel hero report-hero"><div className="plan-tag"><FileText size={17} /> Dane demonstracyjne</div><h2>{title}</h2>
      {kind === "day" && <Segments label="Stan raportu" options={[[false, "Częściowy"], [true, "Końcowy"]]} value={final} onChange={setFinal} />}
      <button type="button" className="primary full" onClick={copy}><Copy size={17} /> Kopiuj raport do GPT</button>
      <div className="grid-two"><button type="button" onClick={() => download(false)}><Download size={15} /> Markdown</button><button type="button" onClick={() => download(true)}><Download size={15} /> JSON</button></div>
      {copied && <p role="status">{copied}</p>}
    </section>
    <h2 className="section-heading">Podgląd raportu</h2><pre className="panel report">{report}</pre>
  </>;
}
