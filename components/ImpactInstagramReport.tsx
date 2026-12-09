"use client";
import {useState} from "react";
const fields=[["views","Visualizaciones"],["reach","Alcance"],["shares","Compartidos"],["saved","Guardados"]] as const;
type Metric={status:"available"|"unavailable";value:number|null};
type Report={status:"no_reel"|"reported"|"unavailable";mediaId:string|null;publishedAt:string|null;metrics:Record<string,Metric>};
function valid(b:any):b is Report{
 if(!b||b.platform!=="instagram"||b.level!=="video"||b.source!=="official-api"||b.period!=="lifetime"||b.traffic!=="all"||b.eligibleForVideoLearning!==false)return false;
 if(b.status==="no_reel")return b.mediaId===null&&b.publishedAt===null&&Object.keys(b.metrics??{}).length===0;
 if(!["reported","unavailable"].includes(b.status)||!/^\d{5,30}$/.test(b.mediaId??"")||typeof b.publishedAt!=="string"||!Number.isFinite(Date.parse(b.publishedAt)))return false;
 const ok=fields.every(([key])=>{const m=b.metrics?.[key];return m&&(m.value===null&&m.status==="unavailable"||Number.isSafeInteger(m.value)&&m.value>=0&&m.status==="available")});
 return ok&&(b.status==="reported")===fields.some(([key])=>b.metrics[key].value!==null);
}
export function ImpactInstagramReport(){
 const [busy,setBusy]=useState(false),[report,setReport]=useState<Report|null>(null),[error,setError]=useState("");
 async function load(){
  if(busy)return;setBusy(true);setReport(null);setError("");
  try{
   const r=await fetch("/api/impacto/meta/report?platform=instagram",{method:"POST",credentials:"same-origin",cache:"no-store"});
   if(!r.ok)throw Error("READ_FAILED");
   const b=await r.json();if(!valid(b))throw Error("INVALID_REPORT");setReport(b);
  }catch{setError("No se pudo confirmar la lectura de Instagram.");}finally{setBusy(false);}
 }
 return <div style={{marginTop:24}}><h3>Instagram: reel reciente</h3><p>Datos acumulados del reel más reciente entre los últimos 25 contenidos de la cuenta verificada. Tráfico total, no comparable con ventanas orgánicas.</p><button type="button" className="gold-button" disabled={busy} onClick={load}>{busy?"Consultando…":"Consultar estadísticas de Instagram"}</button>
 <div role="status" aria-live="polite">{error&&<p>{error}</p>}{report?.status==="no_reel"&&<p>No se encontró un reel en los contenidos consultados.</p>}{report?.status==="unavailable"&&<p>Sin métricas numéricas confirmadas. No equivale a cero.</p>}</div>
 {report&&report.mediaId&&<div><p>Fecha de publicación: {new Date(report.publishedAt!).toLocaleString("es-CO",{timeZone:"America/Bogota"})} (Colombia).</p><table style={{width:"100%",textAlign:"left"}}><thead><tr><th scope="col">Métrica</th><th scope="col">Valor</th></tr></thead><tbody>{fields.map(([k,label])=><tr key={k}><td>{label}</td><td>{report.metrics[k].value===null?"No disponible":report.metrics[k].value!.toLocaleString("es-CO")}</td></tr>)}</tbody></table></div>}
 </div>;
}
