"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {AlertTriangle,CheckCircle2,Clock3,RefreshCcw,ShieldCheck,ExternalLink} from "lucide-react";

type Planned={code:string;title:string;socialAt:string;socialState:string};
type Scheduled={id:string;code:string|null;scheduledAt:string|null;excerpt:string};
type Snapshot={
 status:"ok"|"empty"|"unavailable";checkedAt:string;truncated:boolean;reason:string|null;
 source:"facebook_graph_scheduled_posts";pageId:string|null;queryMode:"detailed"|"minimal"|null;
 posts:Scheduled[];
};
const timeCO=(v:string|null)=>v?new Date(v).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"medium",timeStyle:"short"}):"Sin hora verificable";
const diff=(a:string,b:string|null)=>b?Math.abs(Date.parse(a)-Date.parse(b)):Infinity;
const testId="8077d038-98eb-4729-abe5-425a26267460";

function classify(item:Planned,rows:Scheduled[]){
 const byCode=rows.filter(x=>x.code===item.code);
 if(byCode.length===1)return diff(item.socialAt,byCode[0].scheduledAt)<=90000
  ?{label:"Código y horario coinciden en la API",kind:"match",post:byCode[0]}
  :{label:"REVISAR: código igual con hora diferente",kind:"conflict",post:byCode[0]};
 if(byCode.length>1)return {label:"REVISAR: código repetido en respuesta Meta",kind:"conflict",post:byCode[0]};
 const byTime=rows.filter(x=>diff(item.socialAt,x.scheduledAt)<=60000);
 if(byTime.length===1)return {label:"Coincide la hora, no se ha verificado el contenido",kind:"partial",post:byTime[0]};
 return {label:"No verificado por esta API (NO significa que falte en Business Suite)",kind:"unknown",post:null};
}
export function MetaReconciliation({planned}:{planned:Planned[]}){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [working,setWorking]=useState(false);
 const [error,setError]=useState("");
 const refresh=useCallback(async()=>{
  setWorking(true);setError("");
  try{
   const response=await fetch("/api/meta/publicar?id="+testId+"&scheduled=1",{cache:"no-store"});
   const data=await response.json();
   if(!response.ok||!data.schedule)throw Error("No se pudo consultar Meta Graph");
   setSnapshot(data.schedule as Snapshot);
  }catch(e){setSnapshot(null);setError(e instanceof Error?e.message:"Consulta no disponible")}
  finally{setWorking(false)}
 },[]);
 useEffect(()=>{void refresh()},[refresh]);
 const hasResults=snapshot?.status==="ok";
 const compared=useMemo(()=>planned.map(x=>({item:x,status:hasResults?classify(x,snapshot!.posts):null})),[planned,snapshot,hasResults]);
 const confirmed=compared.filter(x=>x.status?.kind==="match").length;
 const conflicts=compared.filter(x=>x.status?.kind==="conflict").length;
 const empty=snapshot?.status==="empty";
 return <section className="section-card">
  <div className="section-card-header"><div>
   <p className="kicker">CONCILIACIÓN · META GRAPH API · SOLO LECTURA</p>
   <h2>Comprobar reservas registradas en el Centro</h2>
   <p>La consulta de Facebook no es el listado completo de Meta Business Suite. No crea, modifica ni cancela publicaciones.</p>
  </div></div>
  <div style={{padding:"18px 24px"}}>
   <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",alignItems:"center"}}>
    <p><ShieldCheck size={16} style={{verticalAlign:"middle",marginRight:6}}/>
     <strong>{planned.length}</strong> fechas Meta registradas en el Centro ·
     <strong> {confirmed}</strong> coincidencias positivas por código y hora
    </p>
    <button className="muted-button" onClick={()=>void refresh()} disabled={working}>
     <RefreshCcw size={16}/>{working?"Consultando…":"Actualizar consulta"}
    </button>
   </div>
   {snapshot?.status!=="unavailable"&&snapshot&&<p style={{fontSize:14}}>
    Respuesta de Facebook Graph: <strong>{snapshot.posts.length} resultados</strong> en
    <code style={{margin:"0 5px"}}>/scheduled_posts</code>
    {snapshot.pageId&&<>· Página {snapshot.pageId}</>}
    {" · "}{snapshot.queryMode==="minimal"?"Consulta de campos mínimos":"Consulta detallada"}
    {" · "}{timeCO(snapshot.checkedAt)}
   </p>}
   {empty&&<div role="status" style={{margin:"16px 0",padding:"15px 0",borderTop:"1px solid rgba(177,145,94,.35)",borderBottom:"1px solid rgba(177,145,94,.35)"}}>
    <p><AlertTriangle size={17} style={{verticalAlign:"middle",marginRight:7}}/>
     <strong>La API devolvió cero; NO se han comprobado como ausentes las publicaciones de Business Suite.</strong></p>
    <p>Las {planned.length} fechas anotadas permanecen pendientes de conciliación externa. No publiques, reprogrames ni canceles duplicados basándote en este cero.</p>
   </div>}
   {hasResults&&<p><CheckCircle2 size={15} style={{verticalAlign:"middle",marginRight:6}}/>
    {confirmed} coincidencias positivas
    {conflicts>0&&<> · <AlertTriangle size={15} style={{verticalAlign:"middle",marginRight:6}}/>{conflicts} posibles conflictos</>}
    . Las demás entradas siguen sin verificación; no son publicaciones fallidas.</p>}
   {snapshot?.truncated&&<p className="source-note">La consulta tiene más páginas de resultados. No se verificaron todas las reservas.</p>}
   {(error||snapshot?.status==="unavailable")&&<p className="source-note">
    No se pudo verificar el calendario externo: {error||snapshot?.reason||"La API no está disponible"}.
    Ninguna publicación se considera ausente por este motivo.</p>}
   <div style={{overflowX:"auto"}}>
    <table style={{width:"100%",borderCollapse:"collapse",textAlign:"left",fontSize:14}}>
     <thead><tr><th style={{padding:"10px 8px"}}>Mensaje</th><th style={{padding:"10px 8px"}}>Fecha Meta registrada</th><th style={{padding:"10px 8px"}}>Estado de comprobación</th></tr></thead>
     <tbody>{compared.map(({item,status})=><tr key={item.code} style={{borderTop:"1px solid rgba(177,145,94,.25)"}}>
      <td style={{padding:"10px 8px"}}><strong>{item.code}</strong><div>{item.title}</div></td>
      <td style={{padding:"10px 8px"}}>{timeCO(item.socialAt)}</td>
      <td style={{padding:"10px 8px"}}>{status?<><strong>{status.label}</strong>
       {status.post?.scheduledAt&&<div>Hora encontrada: {timeCO(status.post.scheduledAt)}</div>}
       {status.post?.excerpt&&<small>{status.post.excerpt}</small>}
      </>:<strong>Sin comprobante de Meta en esta consulta</strong>}</td>
     </tr>)}</tbody>
    </table>
   </div>
   {planned.length===0&&<p>No existen fechas Meta futuras anotadas en el Centro.</p>}
   <p className="source-note"><Clock3 size={15} style={{verticalAlign:"middle",marginRight:5}}/>
    Facebook: verifica en Meta Business Suite, sección «Planificador» o «Contenido programado», la fecha, el perfil y cada publicación.
    Instagram y las historias requieren conciliación independiente. La coincidencia de una fecha por sí sola no prueba la reserva.
    Hasta registrar los comprobantes, la programación automática continúa desactivada.</p>
   <p><a href="https://business.facebook.com/" target="_blank" rel="noopener noreferrer">
    Abrir Meta Business Suite <ExternalLink size={14} style={{verticalAlign:"middle"}}/></a></p>
  </div>
 </section>;
}
