"use client";
import {useState} from "react";
import {editorialImpactDiagnosis} from "@/lib/impact/editorial-diagnosis.mjs";
const names:Record<string,string>={youtube:"YouTube",facebook:"Facebook",instagram:"Instagram"};
export function ImpactEditorialDiagnosis(){
 const [busy,setBusy]=useState(false),[report,setReport]=useState<ReturnType<typeof editorialImpactDiagnosis>|null>(null);
 async function load(){
  if(busy)return;setBusy(true);setReport(null);
  async function read(url:string){try{const r=await fetch(url,{method:"POST",cache:"no-store",credentials:"same-origin"});return r.ok?await r.json():undefined;}catch{return undefined;}}
  try{
   const [youtube,facebook,instagram]=await Promise.all([read("/api/impacto/youtube/report"),read("/api/impacto/meta/report"),read("/api/impacto/meta/report?platform=instagram")]);
   setReport(editorialImpactDiagnosis({youtube,facebook,instagram}));
  }finally{setBusy(false);}
 }
 return <section className="section-card"><h2>Diagnóstico de alcance</h2><p>Consulta las tres plataformas y genera acciones editoriales a partir de sus datos reales, sin publicar ni contratar servicios.</p><button type="button" className="gold-button" disabled={busy} onClick={load}>{busy?"Consultando…":"Actualizar y analizar alcance"}</button>
 <div role="status" aria-live="polite">{report&&<><p><strong>{report.confirmed} de 3 plataformas con cifras confirmadas.</strong></p>{report.results.map(x=><div key={x.platform} style={{marginTop:16}}><h3>{names[x.platform]}</h3><p>{x.detail}</p><p><strong>Acción:</strong> {x.action}</p></div>)}<p>{report.learning}</p></>}</div></section>;
}
