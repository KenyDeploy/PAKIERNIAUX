export const themes = [
  {id:"light",name:"Jasny błękit",accent:"#1549EE"},
  {id:"lime",name:"Electric Lime",accent:"#C9FF31"},
  {id:"magenta",name:"Neon Magenta",accent:"#F43CB6"},
  {id:"blue",name:"Electric Blue",accent:"#4EA5FF"},
  {id:"violet",name:"Cyber Violet",accent:"#A879FF"},
  {id:"orange",name:"Solar Orange",accent:"#FF9B42"},
  {id:"teal",name:"Arctic Teal",accent:"#34DDBB"},
  {id:"mono",name:"Classic Mono",accent:"#F2F2F2"},
  {id:"graphite-teal",name:"Graphite Teal",accent:"#25DCC6"},
  {id:"ice",name:"Ice Blue",accent:"#70B5FF"},
  {id:"emerald",name:"Emerald",accent:"#4DDDB0"},
  {id:"focus-lime",name:"Focus Lime",accent:"#CEFA38"}
];
export const themeFor = id => themes.find(theme=>theme.id===(id || "light")) || themes[1];
export function saveTheme(data,id) {
  if(!themes.some(theme=>theme.id===id))throw new Error("Nieznany motyw.");
  return {...data,preferences:{...data.preferences,theme:id}};
}
export function themeTokens(id) {
  return {"--accent":themeFor(id).accent,"--on-accent":themeFor(id).id==="light" ? "#ffffff" : "#101510",...(id==="mono"?{"--accent-glow":"transparent","--accent-soft":"#171919","--accent-border":"#737978"}:{})};
}
export function exportSnapshot(data) {
  return JSON.stringify({application:"Pakiernia u Matiego",formatVersion:2,exportedAt:new Date().toISOString(),data},null,2);
}
