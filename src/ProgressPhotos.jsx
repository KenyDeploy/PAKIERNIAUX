import { useEffect, useRef, useState } from "react";
import { Camera, Download, X } from "lucide-react";
import { DialogSheet } from "./DialogSheet.jsx";
import { SectionNav } from "./SectionNav.jsx";
import { compressProgressPhoto, MAX_PROGRESS_PHOTOS, openProgressPhoto, removeProgressPhoto, saveProgressPhoto } from "./progressPhotoStore.js";

const angles = [["front","Przód"],["side","Bok"],["back","Tył"]];
const days = [["1","Poniedziałek"],["2","Wtorek"],["3","Środa"],["4","Czwartek"],["5","Piątek"],["6","Sobota"],["0","Niedziela"]];
const dateLabel = value => new Date(`${value}T12:00:00`).toLocaleDateString("pl-PL");

function Photo({ row, owner }) {
  const [result,setResult] = useState(null);
  const [retry,setRetry] = useState(0);
  useEffect(() => {
    if (!row) return;
    let active = true;
    let saved;
    openProgressPhoto(owner,row).then(value => {
      if (!active) { value.dispose?.(); return; }
      saved = value; setResult({ path:row.path,url:value.url });
    }).catch(error => { if (active) setResult({ path:row.path,error:error.message }); });
    return () => { active=false; saved?.dispose?.(); };
  },[row?.path, owner, retry]);
  if (!row) return <div className="p2-progress-image"><Camera size={24}/><small>Brak zdjęcia</small></div>;
  const current = result?.path === row.path ? result : null;
  return <div className="p2-progress-image">{current?.url ? <img src={current.url} alt={`${dateLabel(row.date)} · ${angles.find(([key]) => key === row.angle)?.[1]}`}/>
    : current?.error ? <><small>{current.error}</small><button type="button" onClick={() => setRetry(retry+1)}>Ponów</button></>
      : <small>Wczytywanie zdjęcia</small>}</div>;
}

export function usePhotoRemovalQueue(owner, pending, onPersist) {
  useEffect(() => {
    if (!pending?.length) return;
    let active = true, running = false;
    async function flush() {
      if (running) return;
      running = true;
      const removed = [];
      for (const row of pending) {
        if (!active) return;
        try { await removeProgressPhoto(owner,row); removed.push(row.path); }
        catch { /* The durable queue will retry. */ }
      }
      if (active && removed.length) onPersist(current => ({ ...current,progressPhotoDeletes: current.progressPhotoDeletes.filter(row => !removed.includes(row.path)) }));
      running = false;
    }
    flush();
    window.addEventListener("online",flush);
    const timer = setInterval(flush, 15000);
    return () => { active=false; window.removeEventListener("online",flush); clearInterval(timer); };
  },[owner, pending, onPersist]);
}

export function ProgressPhotos({ owner, data, today, onPersist }) {
  const photos = data.progressPhotos;
  const dates = [...new Set(photos.map(row => row.date))].sort();
  const [from,setFrom] = useState(null), [to,setTo] = useState(null);
  const left = dates.includes(from) ? from : dates.at(-2) || dates.at(-1);
  const right = dates.includes(to) ? to : dates.at(-1);
  const [angle,setAngle] = useState("front");
  const [dialog,setDialog] = useState(null);
  const [files,setFiles] = useState({});
  const [draftDate,setDraftDate] = useState(today);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [overlay,setOverlay] = useState(false);
  const [preview,setPreview] = useState(null);
  const alive = useRef(true);
  const busyRef = useRef(false);
  useEffect(() => { alive.current=true; return () => { alive.current=false; }; },[]);
  useEffect(() => {
    const file = files[angle];
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  },[files,angle]);
  const selected = [left,right].map(day => photos.find(row => row.date === day && row.angle === angle));
  const reminder = data.preferences?.progressPhotoReminder;
  const weeklyDay = new Date(`${today}T12:00:00`).getDay();
  const late = reminder != null && Number(reminder) === weeklyDay && !dates.some(day =>
    Date.parse(today)-Date.parse(day) >= 0 && Date.parse(today)-Date.parse(day) < 7 * 86400000);
  function close() { if (!busyRef.current) { setDialog(null);setFiles({});setError(""); } }
  async function submit(event) {
    event.preventDefault();
    if (busyRef.current) return;
    const values = new FormData(event.currentTarget);
    const date = String(values.get("date") || today);
    const added = [];
    busyRef.current = true; setBusy(true); setError("");
    try {
      const items = Object.entries(files).filter(([,file]) => file?.size);
      if (!items.length) throw new Error("Wybierz co najmniej jedno zdjęcie.");
      const replacing = photos.filter(row => row.date === date && files[row.angle]);
      if (photos.length - replacing.length + items.length > MAX_PROGRESS_PHOTOS) throw new Error("Osiągnięto limit zdjęć. Usuń starsze zdjęcie przed dodaniem następnego.");
      for (const [view,file] of items) {
        const blob = await compressProgressPhoto(file), id = crypto.randomUUID();
        const photo = { id,date,angle:view,path:`${owner || "local"}/${date}/${id}.jpg`,bytes:blob.size,measurementId:values.get("measurement") || null };
        if (!alive.current) throw new Error("Sesja konta uległa zmianie.");
        await saveProgressPhoto(owner,photo,blob);
        added.push(photo);
      }
      if (!alive.current) throw new Error("Sesja konta uległa zmianie.");
      if (!onPersist(current => {
        const superseded = current.progressPhotos.filter(row => row.date === date && files[row.angle]);
        const kept = current.progressPhotos.filter(row => !superseded.includes(row));
        if (kept.length + added.length > MAX_PROGRESS_PHOTOS) throw new Error("Osiągnięto limit zdjęć.");
        return { ...current,progressPhotos:[...kept,...added],progressPhotoDeletes:[...(current.progressPhotoDeletes || []),...superseded] };
      })) throw new Error("Nie zapisano metadanych. Spróbuj ponownie.");
      if (items.length === 1) setAngle(items[0][0]);
      setTo(date); setDialog(null); setFiles({});
    } catch (cause) {
      const cleanup = await Promise.allSettled(added.map(photo => removeProgressPhoto(owner,photo)));
      if (alive.current) {
        const failed = added.filter((_,index) => cleanup[index].status === "rejected");
        if (failed.length) onPersist(current => ({ ...current, progressPhotoDeletes:[...(current.progressPhotoDeletes || []),...failed] }));
        setError(cause.message);
      }
    } finally { busyRef.current=false; if (alive.current) setBusy(false); }
  }
  async function download(row) {
    try {
      const file = await openProgressPhoto(owner,row);
      try {
        const response = await fetch(file.url);
        if (!response.ok) throw new Error("Nie można pobrać zdjęcia.");
        const object = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = object; link.download = `pakiernia-${row.date}-${row.angle}.jpg`; link.click();
        setTimeout(() => URL.revokeObjectURL(object),1000);
      } finally { file.dispose?.(); }
    } catch (cause) { setError(cause.message); }
  }
  return <>
    <div className="p2-heading"><h2>Zdjęcia sylwetki</h2></div>
    {late && <p className="p2-card">Dzisiaj przypada termin kolejnych zdjęć.</p>}
    <SectionNav label="Ujęcie zdjęcia" options={angles} value={angle} onChange={setAngle} />
    <div className="p2-grid p2-compare progress-compare">{selected.map((row,index) => <section key={index}>
      <label>{index ? "Data porównania" : "Data odniesienia"}<select value={(index ? right : left) || ""} disabled={!dates.length}
        onChange={event => (index ? setTo : setFrom)(event.target.value)}>
        {!dates.length && <option value="">Brak zdjęć</option>}{dates.map(date => <option key={date} value={date}>{dateLabel(date)}</option>)}
      </select></label>
      <Photo row={row} owner={owner}/>
      {row?.measurementId && <small>Powiązany pomiar {data.measurements.find(item => String(item.id) === row.measurementId)?.date || ""}</small>}
      {row && <div className="p2-grid"><button type="button" aria-label={`Pobierz zdjęcie ${index + 1}`} onClick={() => download(row)}><Download size={17}/></button>
        <button type="button" onClick={() => { setError(""); setDialog(row); }}>Usuń</button></div>}
    </section>)}</div>
    <button className="primary-cta" type="button" onClick={() => {setError("");setDraftDate(today);setDialog("upload");}}><Camera size={19}/> Dodaj zdjęcia</button>
    <label className="p2-card p2-reminder">Tygodniowe przypomnienie<select value={reminder ?? ""} onChange={event => {
      const progressPhotoReminder = event.target.value || null;
      onPersist(current => ({ ...current,preferences:{...current.preferences,progressPhotoReminder} }));
    }}><option value="">Wyłączone</option>{days.map(([value,name]) => <option key={value} value={value}>{name}</option>)}</select><small>Przypomnienie pojawia się po otwarciu aplikacji. Zdjęcia są prywatne {owner ? "na koncie" : "na tym urządzeniu"}.</small></label>
    {data.progressPhotoDeletes?.length > 0 && <p role="status">Usuwanie zdjęć oczekuje na zapis pliku.</p>}
    {error && !dialog && <p className="form-error" role="alert">{error}</p>}
    {dialog && <DialogSheet labelledBy="progress-photo-title" className="p2-form" onClose={close} onSubmit={dialog === "upload" ? submit : undefined}>
      <header className="sheet-header"><h2 id="progress-photo-title">{dialog === "upload" ? "Dodaj zdjęcia progresu" : "Usunąć zdjęcie?"}</h2><button className="icon-button" type="button" aria-label="Zamknij" disabled={busy} onClick={close}><X size={20}/></button></header>
      <div className="sheet-body">{dialog === "upload" && <>
        <label>Data zdjęć<input name="date" type="date" max={today} required value={draftDate} onChange={event => setDraftDate(event.target.value)} /></label>
        <label>Powiązany pomiar<select name="measurement" defaultValue=""><option value="">Bez powiązania</option>
          {data.measurements.filter(row => row.id != null).map(row => <option key={row.id} value={row.id}>{dateLabel(row.date)}</option>)}</select></label>
        {angles.map(([key,title]) => <div key={key} className="p2-card"><strong>{title}</strong>
          <label>Galeria · {title}<input type="file" accept="image/*" disabled={busy} onChange={event => {
            const file = event.currentTarget.files?.[0];
            if (file) { setFiles(current => ({...current,[key]:file}));setAngle(key); }
          }}/></label>
          <label>Aparat · {title}<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={event => {
            const file = event.currentTarget.files?.[0];
            if (file) { setFiles(current => ({...current,[key]:file}));setAngle(key); }
          }}/></label></div>)}
        {photos.some(row => row.date === draftDate && files[row.angle]) && <p>Nowe zdjęcie zastąpi istniejące ujęcie dla wybranej daty.</p>}
        {preview && <div><label className="checkbox-line"><input type="checkbox" checked={overlay} onChange={event => setOverlay(event.target.checked)} /> Wzorzec kadru</label>
          <div className="p2-frame-preview"><img src={preview} alt="Przygotowywane zdjęcie"/>{overlay && <Photo row={photos.findLast(row => row.angle === angle)} owner={owner}/>}</div></div>}
      </>}{error && <p role="alert" className="form-error">{error}</p>}</div>
      <footer className="sheet-footer">{dialog === "upload" ? <button className="primary-cta" type="submit" disabled={busy}>{busy ? "Zapisywanie…" : "Zapisz zdjęcia"}</button>
        : <button type="button" className="danger-action" onClick={() => {
          if (onPersist(current => ({ ...current,progressPhotos:current.progressPhotos.filter(row => row.id !== dialog.id),
            progressPhotoDeletes:[...(current.progressPhotoDeletes || []),dialog] }))) close();
          else setError("Nie udało się oznaczyć zdjęcia do usunięcia.");
        }}>Potwierdź usunięcie zdjęcia</button>}</footer>
    </DialogSheet>}
  </>;
}
