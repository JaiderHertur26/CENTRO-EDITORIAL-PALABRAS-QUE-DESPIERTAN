"use client";
import {useEffect,useState} from "react";
type Trend={ready:boolean;days:number;previous?:number;recent?:number};
type Cohort={hours:number;ready:boolean;peers:number;actual?:number;baseline?:number;signal?:string};
type State={analysis:{observations:number;youtube:Trend;facebook:Trend;instagram:Cohort[]},lastRun:{started_at:string;completed_at:string|null;trigger_kind:string;results:Record<string,{status:string;rows:number}>}|null};
const names:Record<string,string>={youtube:"YouTube",facebook:"Facebook",instagram:"Instagram"};
const fmt=(n:number)=>n.toLocaleString("es-CO");
export function ImpactHistory(){
 const [data,setData]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function load(method="GET"){
  setBusy(true);setError("");
  try{const r=await fetch("/api/impacto/history",{method,credentials:"same-origin",cache:"no-store"});if(!r.ok)throw Error("UNAVAILABLE");const b=await r.json();if(!b.analysis||!Number.isSafeInteger(b.analysis.observations))throw Error("INVALID");setData(b);}
  catch{setError("No se pudo confirmar la consulta o recopilación. Las mediciones anteriores se conservan.");}finally{setBusy(false);}
 }
 useEffect(()=>{void load();},[]);
 const stamp=(v:string)=>new Date(v).toLocaleString("es-CO",{timeZone:"America/Bogota"});
 return <section className="section-card"><h2>Historial y recopilación diaria</h2><p>Programación del servidor: una vez al día, a partir de las 2 p. m. (Colombia). No requiere el computador encendido.</p><button type="button" className="gold-button" disabled={busy} onClick={()=>load("POST")}>{busy?"Consultando…":"Recopilar ahora"}</button>
 <div role="status" aria-live="polite">{error&&<p>{error}</p>}{data&&<><p><strong>{fmt(data.analysis.observations)} observaciones históricas consultadas.</strong></p>{data.lastRun?<><p>Última ejecución: {stamp(data.lastRun.started_at)} · {data.lastRun.trigger_kind==="scheduled"?"Programada":"Manual"} · {data.lastRun.completed_at?"Finalizada":"En curso o interrumpida"}</p>{Object.entries(data.lastRun.results).map(([p,r])=><p key={p}>{names[p]}: {r.status==="confirmed"?fmt(r.rows)+" observaciones confirmadas":"Lectura no confirmada"}</p>)}</>:<p>Sin una ejecución registrada todavía.</p>}
 {(["youtube","facebook"] as const).map(p=>{const t=data.analysis[p];return <div key={p}><h3>{names[p]} · evolución semanal</h3>{t.ready?<p>Últimos siete días: {fmt(t.recent!)} visualizaciones; siete días anteriores: {fmt(t.previous!)}. {t.recent!>t.previous!?"Revisar qué contenidos coincidieron con el aumento.":t.recent!<t.previous!?"Revisar constancia y rendimiento por pieza antes de ajustar horarios.":"Mantener la estrategia mientras se reúnen más datos."}</p>:<p>Se requieren 14 días consecutivos con cifras confirmadas; {t.days} días informados.</p>}</div>})}
 <h3>Instagram · comparación de reels</h3>{data.analysis.instagram.map(c=><p key={c.hours}>A las {c.hours} h: {c.ready?"Tasa de compartidos "+(100*c.actual!).toFixed(2)+" % frente a "+(100*c.baseline!).toFixed(2)+" % de "+c.peers+" reels comparables. "+(c.signal==="above"?"Revisar el elemento editorial que pudo favorecer la difusión.":c.signal==="below"?"Examinar título, inicio y llamada a compartir, sin atribuir causas.":"Mantener la estrategia."):"Cohorte en formación; "+c.peers+" comparables disponibles de al menos cinco necesarios."}</p>)}
 <p>Comparaciones descriptivas de tráfico total. No representan causalidad ni aprendizaje exclusivamente orgánico. No publican ni generan gastos.</p></>}</div></section>;
}
