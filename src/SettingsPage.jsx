import { useState } from "react";
import { ArrowLeft, Palette, UserRound, Dumbbell, Ruler, Shield, Info } from "lucide-react";
import { SectionNav } from "./SectionNav.jsx";
import { themes, themeFor, saveTheme, exportSnapshot } from "./preferences.js";
import { readBackup, restoreBackup } from "./backup.js";
import { downloadText } from "./reports.js";
import { version } from "../package.json";
import "./Settings.css";

export function SettingsPage({data,user,cloud,syncStatus,syncConflict,onResolve,conflictBackup,onSync,onSignOut,onPersist,onPreview,onBack,onProfile}) {
  const [draft,setDraft]=useState(themeFor(data.preferences?.theme).id);
  const [error,setError]=useState("");
  const [saved,setSaved]=useState("");
  const [backup,setBackup]=useState(null);
  const recovery = conflictBackup?.();
  const savePreference = (key,value) => {
    try {
      if (!onPersist(current => ({...current, preferences: {...current.preferences,[key]:value}}))) throw new Error("Nie udało się zapisać ustawienia.");
      setError(""); setSaved("Ustawienie zapisane.");
    } catch (cause) { setSaved(""); setError(cause.message); }
  };
  const choose=id=>{setDraft(id);onPreview(id);setSaved("");setError("");};
  const save=()=>{try{if(onPersist(current=>saveTheme(current,draft))){onPreview(null);setSaved("Motyw zapisany.");setError("");}else setError("Nie zapisano motywu. Podgląd pozostaje aktywny; spróbuj ponownie.");}catch(cause){setError(cause.message);}};
  const reset=()=>{const id=themeFor(data.preferences?.theme).id;setDraft(id);onPreview(null);setError("");setSaved("Przywrócono zapisany motyw.");};
  const download=()=>{try{const blob=new Blob([exportSnapshot(data)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="pakiernia-dane.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setSaved("Przygotowano eksport danych. Sprawdź pobrane pliki.");}catch{setError("Nie udało się przygotować eksportu.");}};
  return <div className="settings-page">
    <header className="settings-heading"><button type="button" aria-label="Wróć z ustawień" onClick={onBack}><ArrowLeft size={20}/></button><h1>Ustawienia</h1></header>
    <section className="settings-section settings-training"><h2><Dumbbell size={19}/>Cele i trening</h2>
      <label className="nickname-field">Imię na pulpicie
        <input key={data.preferences?.nickname || ""} autoComplete="given-name" maxLength={24} placeholder="Imię (opcjonalnie)" defaultValue={data.preferences?.nickname || ""}
          onKeyDown={event=>{if(event.key==="Enter") event.currentTarget.blur();}}
          onBlur={event=>{const name=event.target.value.trim();if(name!==(data.preferences?.nickname || "")) savePreference("nickname",name);}}/>
      </label>
      <details className="settings-field"><summary>Dostosuj pulpit</summary>
        {Object.entries({weight:"Masa ciała",food:"Jedzenie",strength:"Wynik siłowy",water:"Woda"}).map(([key,title])=>
          <label key={key} className="settings-switch"><strong>{title}</strong><input type="checkbox" checked={data.preferences?.widgets?.[key]!==false}
            onChange={event=>savePreference("widgets",{...data.preferences?.widgets,[key]:event.target.checked})}/></label>)}
      </details>
      <div className="setting-week"><div><strong>Treningi w tygodniu</strong><small>Cel wyświetlany na ekranie Dziś</small></div><div className="setting-stepper" role="group" aria-label="Treningi w tygodniu"><button type="button" aria-label="Zmniejsz cel tygodnia" disabled={(data.preferences?.weeklyGoal ?? 3) <= 1} onClick={() => savePreference("weeklyGoal",(data.preferences?.weeklyGoal ?? 3)-1)}>−</button><output>{data.preferences?.weeklyGoal ?? 3}</output><button type="button" aria-label="Zwiększ cel tygodnia" disabled={(data.preferences?.weeklyGoal ?? 3) >= 7} onClick={() => savePreference("weeklyGoal",(data.preferences?.weeklyGoal ?? 3)+1)}>+</button></div></div>
      <section className="settings-field"><h3>Zdjęcia w aktywnym treningu</h3><SectionNav label="Zdjęcia w aktywnym treningu" options={[["compact","Kompaktowe"],["large","Duże"],["hidden","Ukryte"]]} value={data.preferences?.exercisePhotoSize || "compact"} onChange={size => savePreference("exercisePhotoSize",size)}/></section>
      <label className="settings-switch"><span><strong>Sygnał końca przerwy</strong><small>Dźwięk lub wibracja przy otwartej aplikacji, jeśli urządzenie je obsługuje. Zawsze dostępny jest komunikat.</small></span><input type="checkbox" checked={Boolean(data.preferences?.restSignal)} onChange={event => savePreference("restSignal",event.target.checked)}/></label>
    </section>
    <section className="settings-section"><h2><Palette size={19}/>Wygląd</h2>
      <div className="theme-grid" role="group" aria-label="Podgląd motywu">{themes.map(theme => <button type="button" className="theme-choice" aria-pressed={draft === theme.id} aria-label={theme.name} key={theme.id} style={{"--preview-accent":theme.accent}} onClick={() => choose(theme.id)}><i aria-hidden="true"/><strong>{theme.name}</strong></button>)}</div>
      <div className="theme-actions"><button type="button" className="primary-cta" onClick={save}>Zapisz motyw</button><button type="button" onClick={reset}>Cofnij podgląd</button></div>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}{saved && <p role="status">{saved}</p>}
    {syncConflict && <section className="settings-section" aria-label="Konflikt synchronizacji"><h2>Równoczesne zmiany danych</h2>
      <p>Wybierz zapis dla zmienionych na obu urządzeniach pozycji. Niezależne zmiany połączą się.</p>
      <ul>{syncConflict.map(path => <li key={path}>{path}</li>)}</ul>
      <div className="settings-actions">{[["local", "Zachowaj wersję z urządzenia"], ["remote", "Zachowaj wersję z chmury"]].map(([value,label]) =>
        <button type="button" key={value} onClick={() => { if (window.confirm(`${label} dla konfliktów?`)) onResolve(value); }}>{label}</button>)}</div>
    </section>}
    <section className="settings-section"><h2><UserRound size={19}/>Konto i synchronizacja</h2><p>{cloud?user?.email || "Zalogowane konto":"Tryb lokalny — dane zapisane w tej przeglądarce."}</p><p>{syncStatus}</p>{cloud&&<div className="settings-actions"><button type="button" onClick={onSync}>Synchronizuj teraz</button><button type="button" onClick={onSignOut}>Wyloguj</button></div>}<button type="button" onClick={onProfile}>Otwórz profil sylwetki i pomiary</button></section>
    <section className="settings-section"><h2><Ruler size={19}/>Jednostki</h2><p>Obciążenia i masa: kg · obwody i wzrost: cm · nawodnienie: l.</p><small>Zmiana jednostek nie jest jeszcze dostępna.</small></section>
    <section className="settings-section"><h2><Shield size={19}/>Dane i prywatność</h2>
      <button type="button" onClick={download}>Pobierz moje dane (JSON)</button>
      {recovery && <div className="settings-actions">
        <button type="button" onClick={() => downloadText(exportSnapshot(recovery.device),"pakiernia-kopia-urządzenia.json","application/json")}>Pobierz kopię urządzenia</button>
        <button type="button" onClick={() => downloadText(exportSnapshot(recovery.cloud),"pakiernia-kopia-chmury.json","application/json")}>Pobierz kopię chmury</button>
      </div>}
      <p>Kopia zawiera wpisy i ustawienia. Pliki zdjęć progresu pobierzesz w widoku Sylwetka → Zdjęcia.</p>
      <label>Wybierz kopię JSON<input type="file" accept=".json,application/json" onChange={async event => {
        const file = event.target.files?.[0];
        setBackup(null);setError("");setSaved("");
        if (!file) return;
        try {
          if (file.size > 20 * 1024 * 1024) throw new Error("Wybierz kopię JSON do 20 MB.");
          setBackup(readBackup(await file.text(),user?.id));
        } catch (cause) { setError(cause.message); }
      }}/></label>
      {backup && <div className="p2-card">
        <p>W kopii jest {backup.data.workouts.length} sesji, {backup.data.plans.length} planów i {backup.data.measurements.length} pomiarów.</p>
        {backup.skippedPhotos > 0 && <p>Pominięte odwołania do zdjęć z innych kont lub urządzeń: {backup.skippedPhotos}.</p>}
        <button type="button" className="danger-action" onClick={() => {
          if (!window.confirm("Przywrócić kopię i zastąpić bieżące wpisy oraz ustawienia?")) return;
          try {
            if (!onPersist(current => restoreBackup(current,backup))) throw new Error("Nie udało się przywrócić kopii.");
            setBackup(null);setSaved("Przywrócono kopię.");setError("");
          } catch (cause) { setError(cause.message); }
        }}>Przywróć kopię</button></div>}
    </section>
    <section className="settings-section"><h2><Info size={19}/>O aplikacji</h2><p>Pakiernia u Matiego · {version}</p><p>Wyniki pochodzą z zapisów użytkownika. Pomiary mają statyczne ilustracje fitness przód/tył; kształt sylwetki nie zmienia się wraz z pomiarami. Wariant neutralny pokazuje wartości bez postaci.</p></section>
  </div>;
}
