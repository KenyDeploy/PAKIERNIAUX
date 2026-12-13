import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { bodyModelRegistry } from "./bodyModelAdapter.js";
import { muscleActivity, muscles, rangeOptions, rangeStart } from "./exerciseMetadata.js";
import { SectionNav } from "./SectionNav.jsx";

// One side of each anatomical region, traced against the original 1024×1536 figures.
const regions = {
  front: {
    frontDelt: ["M320 335 Q342 303 380 295 Q392 324 366 366 L346 395 Q322 406 308 394 Q304 367 320 335Z"],
    sideDelt: ["M312 365 Q319 399 344 402 L332 439 Q309 443 301 419Z"],
    chest: ["M388 322 Q431 306 488 328 Q507 349 502 406 Q483 449 430 440 Q389 437 372 409 Q369 353 388 322Z"],
    biceps: ["M333 444 Q358 440 364 457 Q357 496 337 532 Q320 550 307 531 Q305 501 320 467Z"],
    forearms: ["M299 545 Q323 555 338 543 Q332 587 305 627 L273 712 L257 706 Q261 612 278 569Z"],
    abs: ["M457 449 Q481 461 503 448 L503 610 Q475 615 456 593 Q444 536 444 486Z"],
    obliques: ["M375 447 Q400 461 435 450 Q432 507 448 592 L445 622 Q413 624 397 608 Q397 549 377 493Z"],
    quads: ["M372 704 Q401 666 459 678 L490 761 Q477 905 459 981 Q450 1020 412 1027 Q379 1014 381 977 Q362 898 362 833Z"],
    adductors: ["M495 763 Q503 814 498 875 L479 956 L463 976 Q476 920 479 859Z"],
    calves: ["M384 1061 Q407 1050 421 1071 Q428 1102 413 1145 L395 1230 Q385 1253 377 1239 Q358 1169 359 1119Z"],
  },
  back: {
    rearDelt: ["M317 336 Q331 309 361 302 Q380 325 369 367 Q351 393 309 393 Q298 364 317 336Z"],
    sideDelt: ["M306 372 Q315 399 350 406 L338 439 Q312 447 301 428Z"],
    upperBack: ["M377 307 Q420 275 486 270 Q506 293 503 361 L488 452 Q442 433 402 397 L377 361Z"],
    lats: ["M367 391 Q403 412 467 451 Q472 492 453 527 Q428 542 396 531 Q374 472 360 425Z"],
    lowerBack: ["M497 403 L503 609 Q462 608 411 611 Q426 567 459 544 Q482 512 497 403Z"],
    triceps: ["M321 418 Q351 400 359 425 Q366 464 341 521 Q325 550 300 538 Q285 513 298 471Z"],
    forearms: ["M286 549 Q318 552 338 530 Q340 560 326 608 L279 719 L259 718 Q256 616 276 563Z"],
    glutes: ["M387 631 Q441 611 502 626 L501 737 Q499 784 463 798 Q404 808 368 772 Q365 690 387 631Z"],
    hamstrings: ["M371 791 Q420 814 478 785 Q485 884 461 994 Q452 1029 413 1033 Q385 1017 379 981 Q365 896 371 791Z"],
    calves: ["M385 1049 Q427 1043 451 1085 Q461 1126 442 1185 Q420 1226 415 1272 Q392 1284 380 1261 Q370 1210 358 1147 Q352 1081 385 1049Z"],
  },
};
const female = {
  front: { chest: "translate(6 28) scale(.99 1)", abs: "translate(4 -27)", obliques: "translate(8 -27)", quads: "translate(5 -35)", adductors: "translate(4 -22)", calves: "translate(5 -12)", frontDelt: "translate(12 -15)", sideDelt: "translate(8 -11)", biceps: "translate(6 -8)", forearms: "translate(5 -12)" },
  back: { rearDelt: "translate(16 -10)", sideDelt: "translate(16 -10)", upperBack: "translate(10 -9)", lats: "translate(12 -20)", lowerBack: "translate(4 -40)", glutes: "translate(3 -27)", hamstrings: "translate(4 -40)", calves: "translate(6 -14)", triceps: "translate(12 -12)", forearms: "translate(10 -15)" },
};
const intensity = count => count === 0 ? 0 : count <= 4 ? 1 : count <= 9 ? 2 : 3;
const neutralStats = { direct:0, assist:0, last:null, sessions:new Set(), exercises:new Map() };

export function MuscleMap({ workouts, exercises, today, preferredModel, onExercise, onEditExercise }) {
  const [range,setRange] = useState("30");
  const [view,setView] = useState("front");
  const [model,setModel] = useState(preferredModel === "male" || preferredModel === "female" ? preferredModel : "neutral");
  const [choice,setSelected] = useState(null);
  const { totals, unknown } = useMemo(() => muscleActivity(workouts,exercises,rangeStart(range,today),today),[workouts,exercises,range,today]);
  const ranked=Object.keys(regions[view]).sort((a,b)=>totals.get(b).direct-totals.get(a).direct||totals.get(b).assist-totals.get(a).assist);
  const selected=choice||ranked[0];
  const current = totals.get(selected) || neutralStats;
  const chooseView = next => {
    setView(next);
    if (!regions[next][selected]) setSelected(null);
  };
  return <section className="performance-panel muscle-map" aria-labelledby="muscle-map-title">
    <div className="visually-hidden"><h1 id="muscle-map-title">Mapa mięśni</h1></div>
    <SectionNav label="Okres mapy mięśni" options={rangeOptions} value={range} onChange={setRange}/>
    <div className="muscle-controls"><SectionNav label="Strona sylwetki" options={[["front","Przód"],["back","Tył"]]} value={view} onChange={chooseView}/>
      <select aria-label="Model mapy mięśni" value={model} onChange={event => setModel(event.target.value)}><option value="neutral">Neutralny</option><option value="male">Męski</option><option value="female">Kobiecy</option></select></div>
    <div className="muscle-snapshot">
    {model !== "neutral" && <div className="muscle-figure">
      <img alt="" width="1024" height="1536" src={bodyModelRegistry[model][view]}/>
      <svg viewBox="0 0 1024 1536" aria-label="Wybierz obszar na sylwetce">
        {Object.entries(regions[view]).map(([key,paths]) => {
          const info = totals.get(key), transform = model === "female" ? female[view][key] : undefined;
          return <g key={key} role="button" tabIndex={0} aria-label={muscles[key]} aria-pressed={selected === key}
            data-level={intensity(info.direct || info.assist)} data-assist={info.direct === 0 && info.assist > 0}
            onClick={() => setSelected(key)} onKeyDown={event => {
              if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(key); }
            }}>
            <g transform={transform}>{paths.map(path => <path key={path} d={path}/>)}</g>
            <g transform="translate(1024 0) scale(-1 1)"><g transform={transform}>{paths.map(path => <path key={path} d={path}/>)}</g></g>
          </g>;
        })}
      </svg>
    </div>}
    <div className="body-values">{ranked.map(key=><button key={key} aria-pressed={selected===key} onClick={()=>setSelected(key)}>
      <small>{muscles[key]}</small><b>{totals.get(key).direct} serii</b></button>)}</div></div>
    <ul className="muscle-legend" aria-label="Legenda intensywności">
      {["0","1–4","5–9","10+"].map((label,level) => <li key={label}><i data-level={level}/>{label}</li>)}
      <li><i data-level={2} data-assist="true"/>Pomocniczo</li>
    </ul>
    <section className="muscle-result" aria-live="polite">
      <h2>{muscles[selected]}</h2>
      <dl className="performance-metrics"><div><dt>Serie główne</dt><dd>{current.direct}</dd></div><div><dt>Pomocnicze</dt><dd>{current.assist}</dd></div><div><dt>Sesje</dt><dd>{current.sessions.size}</dd></div></dl>
      {current.last ? <><p className="muted">Ostatni trening · {new Date(current.last).toLocaleDateString("pl-PL")}</p>
        <div>{[...current.exercises.values()].sort((a,b) => b.direct - a.direct || b.assist - a.assist).map(item =>
          <button type="button" className="performance-link" onClick={() => onExercise(item.id)} key={item.id}><span><b>{item.name}</b>
            <small>{item.direct} głównych · {item.assist} pomocniczych</small></span><ChevronRight size={17}/></button>)}</div></>
        : <p className="empty-state">Brak zapisanych serii tej partii w wybranym okresie.</p>}
    </section>
    <label className="muscle-select">Partia mięśniowa<select value={selected} onChange={event => {
      const key = event.target.value;
      setSelected(key); if (!regions[view][key]) setView(view === "front" ? "back" : "front");
    }}>{Object.entries(muscles).map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></label>
    <p className="muted muscle-legend-note">Kolor według serii głównych. Kontur oznacza udział wyłącznie pomocniczy.</p>
    {unknown.length > 0 && <details className="performance-details"><summary>Nieuzupełnione ćwiczenia ({unknown.length})</summary>
      <p className="muted">Te ćwiczenia zaczną liczyć się na mapie po wskazaniu mięśni.</p>
      {unknown.map(item => exercises.some(row => String(row.id) === String(item.id)) ?
        <button className="performance-link" type="button" key={item.id} onClick={() => onEditExercise(item)}>{item.name}<ChevronRight size={17}/></button>
        : <p className="muted" key={item.id}>{item.name}</p>)}</details>}
  </section>;
}
