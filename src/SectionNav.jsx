export function SectionNav({ label, options, value, onChange }) {
  return <div className="p2-segments" role="group" aria-label={label}>{options.map(([id, title]) =>
    <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}>{title}</button>)}</div>;
}
