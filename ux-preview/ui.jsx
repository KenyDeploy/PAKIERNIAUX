import { useId, useLayoutEffect, useRef } from "react";
import { ChevronRight, Dumbbell, X } from "lucide-react";
import { exercisePhotoStyle } from "../src/exercisePhotos.js";
import { isCustomPhoto } from "../src/photoUpload.js";

export function Segments({ label, options, value, onChange }) {
  return <div className="segments" role="group" aria-label={label}>
    {options.map(([id, name]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>)}
  </div>;
}

export function IconButton({ icon: Icon, label, onClick, ...props }) {
  return <button type="button" className="icon-button" aria-label={label} onClick={onClick} {...props}><Icon size={20} aria-hidden="true" /></button>;
}

export function Photo({ exercise, className = "", lazy = true, decorative = false }) {
  const photo = exercisePhotoStyle(exercise);
  if (!photo) return <div className={`photo no-photo ${className}`} aria-label={decorative ? undefined : "Brak zdjęcia"}><Dumbbell aria-hidden="true" /></div>;
  const url = photo.backgroundImage.slice(5, -2);
  const custom = isCustomPhoto(exercise.customPhoto);
  const [col, row] = photo.backgroundPosition.split(" ").map(parseFloat);
  const position = custom ? undefined : { left: `-${col}%`, top: `-${row * 2}%` };
  return <div className={`photo ${custom ? "custom-photo" : "atlas-photo"} ${className}`}>
    <img src={url} alt={decorative ? "" : exercise.name} style={position} loading={lazy ? "lazy" : "eager"} decoding="async" />
  </div>;
}

export function Sheet({ title, children, onClose, extraClass = "" }) {
  const titleId = useId();
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => { if (node.open) node.close(); };
  }, []);
  return <dialog ref={dialog} aria-labelledby={titleId} className={extraClass} onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.currentTarget === event.target) onClose(); }}>
    <div className="sheet-content">
      <header className="row sheet-heading"><h2 id={titleId}>{title}</h2><IconButton icon={X} label="Zamknij" onClick={onClose} /></header>
      {children}
    </div>
  </dialog>;
}

export function RowLink({ children, onClick, className = "" }) {
  return <button type="button" className={`row row-link ${className}`} onClick={onClick}>{children}<ChevronRight size={17} aria-hidden="true" /></button>;
}

export function Meter({ label, value, max }) {
  return <div className="meter" role="progressbar" aria-label={label} aria-valuenow={Math.min(max, value)} aria-valuemin={0} aria-valuemax={max}>
    <span style={{ width: `${Math.max(0, Math.min(1, value / max)) * 100}%` }} />
  </div>;
}
