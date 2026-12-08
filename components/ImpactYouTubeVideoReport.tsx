"use client";
import {useState} from "react";
const metrics=[["views","Vistas"],["engagedViews","Vistas con interacción"],["averageWatchSeconds","Segundos promedio"],["averageViewPercentage","% promedio visto"],["shares","Compartidos"]] as const;
type Row={date:string}&Record<(typeof metrics)[number][0],number|null>;
type Report={reflectionDate:string;videoId:string;startDate:string;endDate:string;rows:Row[];status:string};
const dateFormat=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function ImpactYouTubeVideoReport({initialDate}:{initialDate:string}){
 const [date,setDate]=useState(initialDate),[busy,setBusy]=useState(false),[report,setReport]=useState<Report|null>(null),[error,setError]=useState("");
 async function load(){
  if(!dateFormat(date)||date>initialDate||busy)return;
  const requested=date;setBusy(true);setReport(null);setError("");
  try{
   const r=await fetch("/api/impacto/youtube/report?date="+encodeURIComponent(requested),{method:"POST",cache:"no-store",credentials:"same-origin"});
   if(!r.ok)throw Error("UNAVAILABLE");
   const b=await r.json();
   if(b.level!=="video"||b.reflectionDate!==requested||b.period!=="calendar_day"||b.timeZone!=="America/Los_Angeles"||b.traffic!=="all"||b.eligibleForVideoLearning!==false||!(/^[A-Za-z0-9_-]{11}$/.test(b.videoId))||!dateFormat(b.startDate)||!dateFormat(b.endDate)||b.startDate>b.endDate||!Array.isArray(b.rows)||!["reported_days_only","unavailable"].includes(b.status))throw Error("INVALID");
   const seen=new Set<string>();
   for(const row of b.rows){if(!dateFormat(row.date)||row.date<b.startDate||row.date>b.endDate||seen.has(row.date)||!metrics.every(([key])=>row[key]===null||typeof row[key]==="number"&&Number.isFinite(row[key])&&row[key]>=0))throw Error("INVALID_ROW");seen.add(row.date);}
   setReport(b);
  }catch{setError("No fue posible verificar las estadísticas de esa reflexión. Comprueba que esté publicada y que la conexión de YouTube esté autorizada.");}finally{setBusy(false);}
 }
 return <div style={{marginTop:24}}>
  <h3>Estadísticas por reflexión publicada</h3>
  <label htmlFor="impact-reflection-date">Fecha editorial</label>{" "}
  <input id="impact-reflection-date" type="date" value={date} max={initialDate} disabled={busy} onChange={e=>{setDate(e.target.value);setReport(null);setError("");}}/>{" "}
  <button className="gold-button" disabled={busy||!dateFormat(date)||date>initialDate} type="button" onClick={load}>{busy?"Consultando…":"Consultar video"}</button>
  <div role="status" aria-live="polite">{error&&<p>{error}</p>}{report&&<p>Periodo solicitado: {report.startDate} a {report.endDate} (hora del Pacífico). {report.status==="unavailable"?"Sin observaciones numéricas disponibles. No equivale a cero.":"Informe de la pieza publicada, tráfico total."}</p>}</div>
  {report&&report.rows.length>0&&<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left",borderCollapse:"collapse"}}><caption>Primeros siete días naturales, no 168 horas exactas. No se emplea para aprendizaje orgánico automático.</caption><thead><tr><th scope="col">Fecha</th>{metrics.map(([key,label])=><th key={key} scope="col">{label}</th>)}</tr></thead><tbody>{report.rows.map(row=><tr key={row.date}><td>{row.date}</td>{metrics.map(([key])=><td key={key}>{row[key]===null?"No disponible":row[key].toLocaleString("es-CO")}</td>)}</tr>)}</tbody></table></div>}
 </div>;
}
