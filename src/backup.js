import { validBodyDate } from "./bodyMeasurements.js";
import { isCustomPhoto } from "./photoUpload.js";
import { normalizeData } from "./training.js";
import { attendanceData, withHistory } from "./workoutHistory.js";

const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const validId = id => (typeof id === "string" && id.length > 0) || Number.isFinite(id);
const collections = ["plans","exercises","measurements","workouts","completedDays","mealEntries","mealFavourites","progressPhotos","workoutTrash",
  "manualCompletedDays","legacyAttendanceDays","legacyCompletedDays","legacyMeasurements","bodyGoalHistory"];
function safeTree(value, depth = 0) {
  if (depth > 20) throw new Error("Struktura kopii jest zbyt złożona.");
  if (!value || typeof value !== "object") return;
  for (const [key,item] of Object.entries(value)) {
    if (["__proto__","prototype","constructor"].includes(key)) throw new Error("Kopia zawiera niedozwolone klucze.");
    safeTree(item,depth+1);
  }
}
const required = (condition,message) => { if (!condition) throw new Error(message); };
const validExercise = row => object(row) && validId(row.id) && typeof row.name === "string"
  && (row.customPhoto == null || isCustomPhoto(row.customPhoto));
const validSession = row => object(row) && validId(row.id) && object(row.plan) && Array.isArray(row.exercises) && row.exercises.every(
  exercise => validExercise(exercise) && Array.isArray(exercise.sets) && exercise.sets.every(set => object(set)),
);
export function readBackup(source, owner) {
  required(typeof source === "string" && source.length <= 20 * 1024 * 1024,"Wybierz kopię JSON do 20 MB.");
  let envelope;
  try { envelope=JSON.parse(source); } catch { throw new Error("Nieprawidłowy JSON kopii."); }
  required(object(envelope) && envelope.application === "Pakiernia u Matiego" && [1,2].includes(envelope.formatVersion) && object(envelope.data),
    "Plik nie jest obsługiwaną kopią Pakierni.");
  const data = envelope.data;
  safeTree(data);
  for (const key of collections) required(data[key] == null || Array.isArray(data[key]),`Nieprawidłowe pole ${key}.`);
  required(["plans","exercises","measurements","workouts"].every(key => Array.isArray(data[key])),"W kopii brakuje podstawowych danych.");
  required(data.plans.every(row => object(row) && validId(row.id) && typeof row.name === "string" && Array.isArray(row.exercises)),"Nieprawidłowe plany.");
  required(data.exercises.every(validExercise),"Nieprawidłowe ćwiczenia lub zdjęcia.");
  required(data.workouts.every(validSession) && (data.activeSession == null || validSession(data.activeSession)),"Nieprawidłowe treningi.");
  required(data.measurements.every(row => object(row)),"Nieprawidłowe pomiary.");
  for (const key of ["mealEntries","mealFavourites"]) required((data[key] || []).every(row => object(row) && validId(row.id)
    && typeof row.name === "string" && (key === "mealFavourites" || (validBodyDate(row.date) && /^\d{2}:\d{2}$/.test(row.time)))),"Nieprawidłowe wpisy żywieniowe.");
  const ownProgress = (data.progressPhotos || []).filter(row => object(row) && validId(row.id) && validBodyDate(row.date)
    && ["front","side","back"].includes(row.angle) && typeof row.path === "string" && row.path.startsWith(`${owner || "local"}/`));
  return { data: { ...data, progressPhotos:ownProgress,progressPhotoDeletes:[] }, skippedPhotos:(data.progressPhotos || []).length-ownProgress.length };
}
export function restoreBackup(current, parsed) {
  if (current.activeSession) throw new Error("Zakończ rozpoczęty trening przed przywróceniem kopii.");
  const restored = attendanceData(normalizeData(parsed.data,{
    plans:[],exercises:[],measurements:[],workouts:[],completedDays:[],waterByDate:{},mealEntries:[],mealFavourites:[],
    progressPhotos:[],progressPhotoDeletes:[],activeSession:null,
  }));
  return withHistory(restored,restored.workouts);
}
