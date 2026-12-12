import { exerciseKinds, exerciseMetadata, muscles, movements } from "./exerciseMetadata.js";

export function ExerciseMetadataFields({ value }) {
  return <details className="performance-details">
    <summary>Mięśnie i wzorzec ruchu {exerciseMetadata({trainingMetadata:value}) ? "" : "· nieuzupełnione"}</summary>
    <label>Wzorzec ruchu<select name="trainingMovement" defaultValue={value?.movement ?? ""}><option value="">Nieuzupełniony</option>
      {Object.entries(movements).map(([id,label]) => <option value={id} key={id}>{label}</option>)}</select></label>
    <label>Rodzaj ćwiczenia<select name="trainingKind" defaultValue={value?.kind ?? ""}><option value="">Nieuzupełniony</option>
      {Object.entries(exerciseKinds).map(([id,label]) => <option value={id} key={id}>{label}</option>)}</select></label>
    {[["trainingPrimary","Mięśnie główne",value?.primary],["trainingSecondary","Mięśnie pomocnicze",value?.secondary]].map(([key,label,checked]) =>
      <fieldset key={key}><legend>{label}</legend><div className="muscle-checkboxes">{Object.entries(muscles).map(([id,part]) =>
        <label key={id}><input type="checkbox" name={key} value={id} defaultChecked={checked?.includes(id)}/>{part}</label>)}</div></fieldset>)}
  </details>;
}

export function readTrainingMetadata(form) {
  return { movement: form.get("trainingMovement") || "", kind: form.get("trainingKind") || "",
    primary: form.getAll("trainingPrimary"), secondary: form.getAll("trainingSecondary") };
}
