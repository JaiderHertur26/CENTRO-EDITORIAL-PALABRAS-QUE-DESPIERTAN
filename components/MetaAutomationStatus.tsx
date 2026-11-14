"use client";
import {useEffect,useState} from "react";
import {CheckCircle2,Clock3,RefreshCcw,ShieldAlert} from "lucide-react";

type Status={
 enabled:boolean;schedule:string;externallyDeclared:number;automaticCandidates:number;
 storyPlans:number;externalStoryPlans:number;
 excludedCodes:string[];lastReadAt:string;
 next:Array<{code:string;title:string;socialAt:string;channels:Record<string,{state:string;metaPostId:string|null;scheduledAt:string|null}>}>;
};
const id="8077d038-98eb-4729-abe5-425a26267460";
function dateCO(v:string){return new Date(v).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"medium",timeStyle:"short"})}
export function MetaAutomationStatus(){
 const [value,setValue]=useState<Status|null>(null);
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(false);
 async function reload(){
  setLoading(true);setError("");
  try{
   const r=await fetch("/api/meta/publicar?id="+id+"&auto=1",{cache:"no-store"});
   const body=await r.json();
   if(!r.ok||!body.automation)throw Error("No se pudo leer el estado del publicador automático");
   setValue(body.automation);
  }catch(e){setError(e instanceof Error?e.message:"Conexión no disponible")}
  finally{setLoading(false)}
 }
 useEffect(()=>{void reload()},[]);
 return <section className="section-card">
  <div className="section-card-header">
   <div><p className="kicker">AUTOMATIZACIÓN EDITORIAL</p><h2>Publicador automático · Facebook e Instagram</h2>
    <p>Feeds e historias de publicaciones aprobadas. Se conservan los feeds ya programados en Meta; sus historias tienen planificación independiente y solo se envían tras comprobar el feed.</p>
   </div>
  </div>
  <div style={{padding:"18px 24px"}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
    <p>{value?.enabled?<><CheckCircle2 size={17} style={{verticalAlign:"middle",marginRight:7}}/><strong>PUBLICADOR ACTIVO</strong></>:<><ShieldAlert size={17} style={{verticalAlign:"middle",marginRight:7}}/><strong>{loading?"Verificando estado":"Publicador desactivado o sin verificación"}</strong></>}</p>
    <button type="button" className="muted-button" onClick={()=>void reload()} disabled={loading}><RefreshCcw size={15}/>{loading?"Comprobando…":"Actualizar estado"}</button>
   </div>
   {error&&<p className="source-note" role="alert">{error}</p>}
   {value&&<>
    <p><Clock3 size={15} style={{verticalAlign:"middle",marginRight:6}}/>{value.schedule}</p>
    <p><strong>{value.storyPlans||0}</strong> publicaciones con historias programadas en el ejecutor: <strong>{(value.storyPlans||0)*2}</strong> historias (Facebook e Instagram).
     De ellas, <strong>{value.externalStoryPlans||0}</strong> tienen feeds ya programados externamente y <strong>{value.automaticCandidates}</strong> tienen feed automatizado por el Centro.</p>
    <div className="source-note">Los feeds previamente programados no se repiten. Sus historias se ejecutarán a partir de las 7:15 p. m. únicamente si Meta confirma el feed correspondiente. Las historias se preparan con imagen vertical automáticamente; el horario exacto puede variar hasta 15 minutos en Vercel Hobby.</div>
    <div style={{overflowX:"auto"}}>
     <table style={{width:"100%",borderCollapse:"collapse",textAlign:"left",fontSize:14}}>
      <thead><tr><th style={{padding:"10px 8px"}}>Publicación</th><th style={{padding:"10px 8px"}}>Hora objetivo</th><th style={{padding:"10px 8px"}}>Facebook / Instagram</th></tr></thead>
      <tbody>{value.next.map(x=><tr key={x.code} style={{borderTop:"1px solid rgba(177,145,94,.22)"}}>
       <td style={{padding:"10px 8px"}}><strong>{x.code}</strong><div>{x.title}</div></td>
       <td style={{padding:"10px 8px"}}>{dateCO(x.socialAt)}</td>
       <td style={{padding:"10px 8px"}}>{Object.entries(x.channels).map(([ch,receipt])=><div key={ch}>
        {ch.replace("facebook","Facebook").replace("instagram","Instagram").replace("feed","feed").replace("story","historia")}: {receipt.state==="pending"?"Pendiente automático":receipt.state==="published"?"Publicado":receipt.state==="needs_review"?"Necesita revisión":receipt.state==="scheduled"?"Historia programada en el Centro":receipt.state==="external_schedule_recorded"?"Feed programado externamente (declarado)":receipt.state==="not_scheduled"?"Sin programación":receipt.state}
        {receipt.scheduledAt&&<small> · {dateCO(receipt.scheduledAt)}</small>}
        {receipt.metaPostId&&<small> · ID {receipt.metaPostId}</small>}
       </div>)}</td>
      </tr>)}</tbody>
     </table>
    </div>
   </>}
  </div>
 </section>;
}
