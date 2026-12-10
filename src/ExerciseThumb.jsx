import { Dumbbell } from "lucide-react";
import { exercisePhotoStyle } from "./exercisePhotos.js";
import { isCustomPhoto } from "./photoUpload.js";

export function ExerciseThumb({ exercise, decorative = false, eager = false }) {
  const photo = exercise && exercisePhotoStyle(exercise);
  if (!photo) return <span className="p2-exercise-placeholder" aria-hidden="true"><Dumbbell size={18}/></span>;
  const custom = isCustomPhoto(exercise.customPhoto);
  const [col, row] = photo.backgroundPosition.split(" ").map(parseFloat);
  return <span className={`exercise-photo-thumb p2-exercise-thumb${custom ? " p2-exercise-custom" : ""}`}>
    <img alt={decorative ? "" : exercise.name} src={photo.backgroundImage.slice(5, -2)}
      loading={eager ? "eager" : "lazy"} decoding="async" style={custom ? undefined : { left: `-${col}%`, top: `-${row * 2}%` }} />
  </span>;
}
