"use client";
import {useState} from "react";
type ReportRow={date:string;views:number;estimatedMinutesWatched:number};
export function ImpactYouTubeReport(){
 const [busy,setBusy]=useState(false),[rows,setRows]=useState<ReportRow[]|null>(null),[error,setError]=useState("");
 async function load(){
  setBusy(true);setRows(null);setError("");
  try{
   const r=await fetch("/api/impacto/youtube/report",{method:"POST",cache:"no-store",credentials:"same-origin"});
   if(!r.ok)throw Error("REPORT_UNAVAILABLE");
   const b=await r.json();
   if(b.level!=="channel"||b.period!=="calendar_day"||b.eligibleForVideoLearning!==false||!Array.isArray(b.rows)||!b.rows.every((x:ReportRow)=>typeof x.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isSafeInteger(x.views)&&x.views>=0&&Number.isSafeInteger(x.estimatedMinutesWatched)&&x.estimatedMinutesWatched>=0))throw Error("REPORT_INVALID");
   setRows(b.rows);
  }catch{setError("No se pudo verificar el informe. Revise la autorización y vuelva a intentarlo.");}finally{setBusy(false);}
 }
 return <div style={{marginTop:18}}><button className="gold-button" disabled={busy} type="button" onClick={load}>{busy?"Consultando…":"Consultar informe real"}</button>
 <div role="status" aria-live="polite">{error&&<p>{error}</p>}{rows&&<p>{rows.length?"Informe de canal recibido de YouTube. No es una medición por video.":"La API no devolvió observaciones. No equivale a cero visualizaciones."}</p>}</div>
 {rows&&rows.length>0&&<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left",borderCollapse:"collapse"}}><caption>Datos diarios del canal · tráfico total</caption><thead><tr><th scope="col">Fecha</th><th scope="col">Vistas</th><th scope="col">Minutos estimados</th></tr></thead><tbody>{rows.map(r=><tr key={r.date}><td>{r.date}</td><td>{r.views.toLocaleString("es-CO")}</td><td>{r.estimatedMinutesWatched.toLocaleString("es-CO")}</td></tr>)}</tbody></table></div>}
 </div>;
}
