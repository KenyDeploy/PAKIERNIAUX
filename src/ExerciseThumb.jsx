import { useState } from "react";
import { Dumbbell } from "lucide-react";
import { exercisePhotoStyle } from "./exercisePhotos.js";
import { isCustomPhoto } from "./photoUpload.js";

export function ExerciseThumb({ exercise, decorative = false, eager = false, className = "" }) {
  const [failedSource, setFailedSource] = useState(null);
  const photo = exercise && exercisePhotoStyle(exercise);
  const source = photo?.backgroundImage.slice(5, -2);
  if (!source || failedSource === source) return <span className={`p2-exercise-placeholder ${className}`}
    role={decorative ? undefined : "img"} aria-label={decorative ? undefined : "Brak zdjęcia ćwiczenia"} aria-hidden={decorative || undefined}><Dumbbell size={22}/></span>;
  const custom = isCustomPhoto(exercise.customPhoto);
  const [column, row] = photo.backgroundPosition.split(" ").map(parseFloat);
  return <span className={`exercise-photo-thumb p2-exercise-thumb ${custom ? "p2-exercise-custom " : ""}${className}`}>
    <img alt={decorative ? "" : exercise.name} src={source} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false}
      onError={() => setFailedSource(source)} style={custom ? undefined : { left: `-${column}%`, top: `-${row * 2}%` }} />
  </span>;
}
