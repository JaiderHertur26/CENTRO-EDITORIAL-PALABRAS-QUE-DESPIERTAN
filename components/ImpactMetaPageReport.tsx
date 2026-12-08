"use client";
import {useState} from "react";
import {normalizeMetaPageReport} from "@/lib/impact/meta-report-display.mjs";
const labels:Record<string,string>={page_media_view:"Visualizaciones de contenido",page_total_media_view_unique:"Personas con visualizaciones"};
export function ImpactMetaPageReport(){
 const [busy,setBusy]=useState(false),[report,setReport]=useState<ReturnType<typeof normalizeMetaPageReport>|null>(null),[error,setError]=useState("");
 async function load(){
  if(busy)return;setBusy(true);setReport(null);setError("");
  try{
   const response=await fetch("/api/impacto/meta/report",{method:"POST",credentials:"same-origin",cache:"no-store"});
   if(!response.ok){const b=await response.json().catch(()=>null);const reason=typeof b?.reason==="string"&&/^META_[A-Z0-9_]{1,64}$/.test(b.reason)?b.reason:"READ_FAILED";throw Error(reason);}
   setReport(normalizeMetaPageReport(await response.json()));
  }catch(e){setError("No se pudo confirmar la lectura estadística de Facebook. Diagnóstico: "+(e instanceof Error&&/^[A-Z0-9_]{1,80}$/.test(e.message)?e.message:"READ_FAILED"));}
  finally{setBusy(false);}
 }
 return <div style={{marginTop:20}}>
 <h3>Estadísticas de la página de Facebook</h3>
 <p>Datos diarios agregados; no equivalen a estadísticas por video ni a tráfico exclusivamente orgánico.</p>
 <button type="button" className="gold-button" disabled={busy} onClick={load}>{busy?"Consultando…":"Consultar estadísticas de Facebook"}</button>
 <div role="status" aria-live="polite">{error&&<p>{error}</p>}{report&&<p>Intervalo solicitado: {report.requestedStart} a {report.requestedEnd}. Los períodos se presentan con el cierre reportado por Meta.</p>}</div>
 {report?.reports.map(r=><div key={r.metric}><h4>{labels[r.metric]}</h4>{r.reason?<p>Consulta no confirmada ({r.reason}). No equivale a cero.</p>:r.observations.length===0?<p>Sin observaciones disponibles. No equivale a cero.</p>:<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th scope="col">Cierre del período (UTC)</th><th scope="col">Valor</th></tr></thead><tbody>{r.observations.map(o=><tr key={o.endTime}><td>{o.endTime}</td><td>{o.value===null?"No disponible":o.value.toLocaleString("es-CO")}</td></tr>)}</tbody></table></div>}</div>)}
 </div>;
}
