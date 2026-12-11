import React, { useState } from "react";
import { SmoothChart } from "./SmoothChart";
import { measurementChange } from "./training";
import { ExerciseThumb } from "./ExerciseThumb.jsx";
import { exercisePhotoStyle } from "./exercisePhotos";
import { isCustomPhoto } from "./photoUpload.js";

const metrics = [["weight", "Masa ciała", "kg"], ["biceps", "Biceps", "cm"], ["chest", "Klatka", "cm"], ["waist", "Talia", "cm"], ["thigh", "Udo", "cm"]];
const fmt = value => value == null ? "—" : Number(value).toLocaleString("pl-PL", { maximumFractionDigits: 1 });
export function BodyProgress({ measurements }) {
  const [selected, setSelected] = useState("biceps");
  return <section className="card body-progress"><div className="card-head"><div><span className="eyebrow">MAPA POMIARÓW</span><h2>Twoja sylwetka</h2></div></div>
    <div className="body-map-layout">
      <svg className="body-map" viewBox="0 0 180 330" role="img" aria-label="Sylwetka z zaznaczonymi miejscami pomiarów">
        <defs><linearGradient id="bodyFill" x2="1" y2="1"><stop stopColor="#384733"/><stop offset="1" stopColor="#141d16"/></linearGradient></defs>
        <g fill="url(#bodyFill)" stroke="#75876a" strokeWidth="1.4">
          <ellipse cx="90" cy="30" rx="20" ry="24" />
          <path d="M79 53 L77 65 Q57 65 49 76 L35 130 L23 169 Q22 177 30 178 L44 147 L57 111 L64 150 L62 177 L57 217 L63 303 Q66 311 74 302 L83 224 L90 192 L97 224 L106 302 Q114 311 117 303 L123 217 L118 177 L116 150 L123 111 L136 147 L150 178 Q158 177 157 169 L145 130 L131 76 Q123 65 103 65 L101 53" />
        </g>
        <g fill="none" stroke="#8ca17c" strokeWidth="1" opacity=".6"><path d="M66 91 Q90 106 114 91 M90 78 V151 M69 123 Q90 130 111 123 M65 153 Q90 161 115 153 M64 183 L83 204 M116 183 L97 204" /></g>
        {[[48,108,"biceps"],[90,93,"chest"],[90,151,"waist"],[69,221,"thigh"]].map(([x,y,key]) => <g key={key}><circle cx={x} cy={y} r="10" fill={selected === key ? "var(--accent)" : "#4b6838"} opacity=".25"/><circle cx={x} cy={y} r="4" fill={selected === key ? "var(--accent)" : "#9aba82"}/></g>)}
      </svg>
      <div className="body-metrics">{metrics.map(([key,label,unit]) => {
        const change = measurementChange(measurements, key);
        return <button type="button" key={key} className={selected === key ? "selected" : ""} onClick={() => setSelected(key)}>
          <span>{label}</span><b>{fmt(change.latest)} <small>{unit}</small></b>
          <small className="measurement-delta">{change.delta == null ? "Potrzebne 2 pomiary" : `${change.delta > 0 ? "+" : ""}${fmt(change.delta)} ${unit} od poprzedniego`}</small>
        </button>;
      })}</div>
    </div><p className="muted body-note">Zmiana oznacza różnicę między dwoma ostatnimi dostępnymi pomiarami danej partii. Kierunek zmiany oceniaj zgodnie ze swoim celem.</p>
  </section>;
}
export function TrendChart(props) { return <SmoothChart {...props}/>; }
export function ExerciseVisual({ exercise }) {
  const photo = exercisePhotoStyle(exercise);
  return <figure className="exercise-visual"><ExerciseThumb exercise={exercise} className="exercise-photo"/>{photo && <figcaption>{isCustomPhoto(exercise.customPhoto) ? "Twoje zdjęcie" : "Wizualizacja AI"}</figcaption>}</figure>;
}
