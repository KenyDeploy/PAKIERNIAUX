import {foodFormat,foodTotals,foodFields} from "./nutrition";

function Meter({amount,target}){
  if(!(target>0)||amount==null)return null;
  return <div className="bar"><i style={{width:Math.min(100,100*amount/target)+"%"}}/></div>;
}
function remaining(value,goal){
  return goal>0&&value!=null?(value>goal?"Ponad cel o ":"Zostało ")+foodFormat(Math.abs(goal-value)):null;
}
export function Balance({rows,goals={},full}){
  if(!rows.length)return <p>Dodaj pierwszy posiłek</p>;
  const t=foodTotals(rows), k=t.kcal, rest=remaining(k.value,goals?.kcal);
  return <>
    <div className="between calories"><h3>{foodFormat(k.value)} <small>{goals?.kcal>0?"/ "+foodFormat(goals.kcal):""} kcal</small></h3>
      {!k.missing&&rest&&<span>{rest} kcal</span>}</div>
    <Meter amount={k.value} target={goals?.kcal}/>
    <div className="macros">{foodFields.slice(1).map(([key,label])=>{
      const item=t[key],goal=goals?.[key],left=remaining(item.value,goal);
      return <div key={key}><small>{key==="carbs"?"Węgle":label}</small>
        <b>{foodFormat(item.value)}{item.value!=null?" g":""}{item.missing?" *":""}</b>
        {full&&<><Meter amount={item.value} target={goal}/>{!item.missing&&left&&<small>{left} g</small>}</>}
      </div>;
    })}</div>
    {Object.values(t).some(row=>row.missing>0)&&<small>* Niepełne dane posiłków</small>}
  </>;
}
