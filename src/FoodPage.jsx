import { Balance } from "./Balance";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Ellipsis, Plus, Utensils, X } from "lucide-react";
import { DialogSheet } from "./DialogSheet.jsx";
import { DraftDialogSheet } from "./DraftDialogSheet.jsx";
import { SectionNav } from "./SectionNav.jsx";
import { foodFields, foodFormat, foodTotals, mealValues, optionalAmount, portionValues, shiftDay } from "./nutrition.js";

const dateLabel = day => new Date(`${day}T12:00:00`).toLocaleDateString("pl-PL");
const timeNow = () => new Date().toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
const Header = ({ title, onClose }) => <header className="sheet-header"><h2 id="food-title">{title}</h2><button className="icon-button" type="button" aria-label="Zamknij" onClick={onClose}><X size={20} /></button></header>;

function MealForm({ item, day, template, onSave, onClose }) {
  const [portion,setPortion]=useState("1");
  const [favorite,setFavorite]=useState(false);
  const [values, setValues] = useState({ time: timeNow(), date: day, ...item });

  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  function change(event) {
    setDirty(true);
    setValues(current => ({ ...current, [event.target.name]: event.target.value }));
  }
  return <DraftDialogSheet className="p2-form" labelledBy="food-title" dirty={dirty} onClose={onClose}
    onSubmit={event => {
      event.preventDefault();
      try {
        const base=mealValues(values,day,template);
        const portions=template||item?base:{...base,...portionValues(base,portion)};
        if (!onSave(portions,favorite?mealValues(values,day,true):null)) setError("Nie udało się zapisać. Spróbuj ponownie."); }
      catch (cause) { setError(cause.message); }
    }}>{close => <>
      <Header title={template ? "Ulubiony posiłek" : item ? "Edytuj posiłek" : "Dodaj posiłek"} onClose={close} />
      <div className="sheet-body">
        <label>Nazwa<input name="name" required maxLength={140} value={values.name || ""} onChange={change}/></label>
        {!template&&!item&&<label>Liczba porcji<input inputMode="decimal" value={portion} onChange={event=>{setDirty(true);setPortion(event.target.value)}} required/></label>}
        <div className="macro-inputs">{foodFields.map(([id,label,unit]) => <label key={id}>{label} ({unit})
          <input name={id} type="text" inputMode="decimal" value={values[id] ?? ""} onChange={change} /></label>)}</div><small>{!template&&!item?"Na jedną porcję. ":""}Wpisz tylko wartości, które znasz.</small>
        {!template&&!item&&<label className="save-fav"><input type="checkbox" checked={favorite} onChange={event=>{setDirty(true);setFavorite(event.target.checked)}}/>Dodaj do ulubionych</label>}
        {!template && <div className="p2-grid"><label>Data<input name="date" type="date" value={values.date} onChange={change} required /></label>
          <label>Godzina<input name="time" type="time" value={values.time} onChange={change} required /></label></div>}
        <details open={item?.note?true:undefined}><summary>Notatka</summary><label>Notatka<textarea name="note" value={values.note ?? ""} onChange={change}/></label></details>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="sheet-footer"><button className="primary-cta" type="submit">{template ? "Zapisz wzorzec" : "Zapisz posiłek"}</button></footer>
    </>}</DraftDialogSheet>;
}

export function FoodPage({ data, today, onPersist, quickMeal, onQuickClose }) {
  const [day, setDay] = useState(today);
  const [view, setView] = useState("daily");
  const [dialog, setDialog] = useState(null);
  const [item, setItem] = useState(null);
  const [ratio, setRatio] = useState("1");
  const [error, setError] = useState("");
  const rows = data.mealEntries.filter(row => row.date === day).sort((a,b) => a.time.localeCompare(b.time));
  const favourites = data.mealFavourites;
  const goals = data.nutritionGoals || {};
  const close = () => { setDialog(null); setItem(null); setError(""); onQuickClose(); };
  const open = (next, row = null) => { setDialog(next); setItem(row); setError(""); setRatio("1"); };
  function store(key, values, previous, favorite) {
    const id = previous?.id || crypto.randomUUID();
    const updated = { ...values, id, updatedAt: Date.now() };
    const saved = onPersist(current => {
      if (previous && current[key].find(row => row.id === id)?.updatedAt !== previous.updatedAt) throw new Error("Ten wpis zmienił się. Otwórz aktualną wersję.");
      return { ...current, ...(favorite?{mealFavourites:[{...favorite,id:crypto.randomUUID(),updatedAt:Date.now()},...current.mealFavourites]}:{}), [key]: previous ? current[key].map(row => row.id === id ? updated : row) : [...current[key], updated] };
    });
    if (saved) {
      if (values.date) { setView("daily"); setDay(values.date); }
      close();
    }
    return saved;
  }
  function perform(action) {
    try { if (!action()) setError("Nie udało się zapisać. Spróbuj ponownie."); }
    catch (cause) { setError(cause.message); }
  }
  let scaled;
  if (dialog === "portion") { try { scaled = portionValues(item, ratio); } catch { /* Wait for valid input. */ } }
  return <>
    <div className="page-heading p2-heading"><h1>Jedzenie</h1><button type="button" onClick={() => open("goals")}>Cele</button></div>
    <div className="p2-date">
      <button type="button" className="icon-button" aria-label="Poprzedni dzień" onClick={() => setDay(shiftDay(day,-1))}><ChevronLeft size={20}/></button>
      <label><span className="visually-hidden">Data dziennika</span><input type="date" value={day} onChange={event => { if (event.target.value) setDay(event.target.value); }} /></label>
      <button type="button" className="icon-button" aria-label="Następny dzień" onClick={() => setDay(shiftDay(day,1))}><ChevronRight size={20}/></button>
    </div>
    {rows.length>0&&<div className="native"><section className="panel energy"><Balance rows={rows} goals={goals} full/>{!goals?.kcal&&<button className="link" onClick={()=>open("goals")}>Ustaw cel kalorii</button>}</section></div>}
    <SectionNav label="Widoki żywienia" options={[["daily","Dziennik"],["favourites","Ulubione"]]} value={view} onChange={setView} />
    {view === "daily" ? <>
      <div className="p2-heading"><h2>Posiłki</h2><button type="button" onClick={() => open("copy")}>Kopiuj wcześniejszy</button></div>
      <section className="p2-list meal-rows">{rows.length ? rows.map(row => <article className="s2-card" key={row.id}><span className="s2-icon"><Utensils size={19}/></span><div>
        <button className="editMeal" onClick={()=>open("meal", row)}><b>{row.name}</b><small>{row.time}{row.protein!=null?" · "+foodFormat(row.protein)+" g białka":""}</small></button>
        {row.note && <small>{row.note}</small>}</div>
        <strong>{foodFormat(row.kcal)} kcal</strong><button type="button" className="icon-button" aria-label={`Opcje: ${row.name}`} onClick={() => open("options", row)}><Ellipsis size={20}/></button></article>)
        : <div className="s2-card s2-empty"><Utensils size={22}/><p>Brak posiłków w tym dniu.</p></div>}</section>
      <button className="primary-cta" type="button" onClick={() => open("meal")}><Plus size={19}/> Dodaj posiłek</button>
    </> : <>
      <div className="p2-heading"><h2>Ulubione posiłki</h2><button type="button" onClick={() => open("template")}><Plus size={17}/> Wzorzec</button></div>
      <section className="p2-list meal-rows">{favourites.map(row => <article className="s2-card" key={row.id}><span className="s2-icon"><Utensils size={19}/></span><div><h3>{row.name}</h3><small>{foodFormat(row.kcal)} kcal · porcja bazowa</small></div>
        <button type="button" className="icon-button" aria-label={`Opcje wzorca: ${row.name}`} onClick={() => open("template-options", row)}><Ellipsis size={18}/></button>
        <button type="button" className="icon-button" aria-label={`Dodaj porcję: ${row.name}`} onClick={() => open("portion", row)}><Plus size={19}/></button></article>)}
        {!favourites.length && <p>Dodaj wzorzec lub zapisz posiłek jako ulubiony.</p>}</section>
    </>}
    {(quickMeal || ["meal","template"].includes(dialog)) && <MealForm item={item} day={day} template={dialog === "template"}
      onClose={close} onSave={(values,favorite) => store(dialog === "template" ? "mealFavourites" : "mealEntries", values, item, favorite)} />}
    {dialog && !["meal","template"].includes(dialog) && <DialogSheet labelledBy="food-title" onClose={close} className="p2-form" onSubmit={dialog === "goals" ? event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      perform(() => {
        const next = Object.fromEntries(foodFields.map(([key]) => [key, optionalAmount(values.get(key))]));
        if (Object.values(next).some(value => value != null && (!Number.isFinite(value) || value < 1))) throw new Error("Cel powinien wynosić co najmniej 1.");
        const saved = onPersist(current => ({ ...current, nutritionGoals: next }));
        if (saved) close();
        return saved;
      });
    } : undefined}>
      <Header title={dialog === "goals" ? "Cele żywieniowe" : dialog === "copy" ? "Kopiuj wcześniejszy posiłek" : dialog.startsWith("remove") ? "Usunąć wpis?" : item.name} onClose={close} />
      <div className="sheet-body">
        {dialog === "goals" && foodFields.map(([key,label,unit]) => <label key={key}>{label} ({unit})<input type="number" name={key} min="1" step="any" defaultValue={goals[key] ?? ""}/></label>)}
        {dialog === "copy" && data.mealEntries.filter(row => row.date < day).sort((a,b) => b.date.localeCompare(a.date)).map(row =>
          <button type="button" className="secondary-cta" key={row.id} onClick={() => perform(() => store("mealEntries", { ...row, date:day, time:timeNow() }))}>{row.name} · {dateLabel(row.date)}</button>)}
        {dialog === "copy" && !data.mealEntries.some(row => row.date < day) && <p>Brak wcześniejszych posiłków.</p>}
        {dialog === "portion" && <>
          <SectionNav label="Typowe porcje" options={["0,5","1","1,5","2"].map(n => [n,n])} value={ratio} onChange={setRatio} />
          <label>Mnożnik porcji<input inputMode="decimal" value={ratio} onChange={event => setRatio(event.target.value)}/></label>
          {scaled && <p>{foodFormat(scaled.kcal)} kcal · B {foodFormat(scaled.protein)} · W {foodFormat(scaled.carbs)} · T {foodFormat(scaled.fat)} g</p>}
        </>}
        {dialog === "options" && <>
          <button type="button" className="secondary-cta" onClick={() => open("meal",item)}>Edytuj posiłek</button>
          <button type="button" className="secondary-cta" onClick={() => perform(() => {
            const { name, note, kcal, protein, carbs, fat } = item;
            return store("mealFavourites", { name, note, kcal, protein, carbs, fat });
          })}>Zapisz jako ulubiony</button><button type="button" className="danger-action" onClick={() => open("remove",item)}>Usuń posiłek</button></>}
        {dialog === "template-options" && <><button type="button" className="secondary-cta" onClick={() => open("template",item)}>Edytuj wzorzec</button>
          <button type="button" className="danger-action" onClick={() => open("remove-template",item)}>Usuń wzorzec</button></>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      {dialog === "goals" && <footer className="sheet-footer"><button className="primary-cta" type="submit">Zapisz cele</button></footer>}
      {dialog === "portion" && <footer className="sheet-footer"><button type="button" className="primary-cta" disabled={!scaled}
        onClick={() => perform(() => store("mealEntries", { name: item.name, note: item.note, ...scaled, date: day, time: timeNow() }))}>Dodaj do dziennika</button></footer>}
      {dialog.startsWith("remove") && <footer className="sheet-footer"><button type="button" className="danger-action" onClick={() => perform(() => {
        const key = dialog === "remove" ? "mealEntries" : "mealFavourites";
        const saved = onPersist(current => ({ ...current, [key]: current[key].filter(row => row.id !== item.id) }));
        if (saved) close();
        return saved;
      })}>Potwierdź usunięcie</button></footer>}
    </DialogSheet>}
  </>;
}
