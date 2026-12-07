import {NextRequest,NextResponse} from "next/server";
import {verifyEditor,sessionClient} from "@/lib/supabase";
import {parseDelivery,validDate,youtubeId} from "@/lib/video-editorial";
export const dynamic="force-dynamic";
const reply=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const error=(message:string,status=400)=>reply({error:message},status);
const fields="reflection_date,title,bible_reference,liturgical_day,reflection,youtube_id,status,published_at,updated_at";
async function access(){const user=await verifyEditor();if(!user)return null;const db=await sessionClient();return db?{db,user}:null}
export async function GET(){const a=await access();if(!a)return error("Acceso restringido",403);const {data,error:e}=await a.db.from("daily_reflection_videos").select(fields).order("reflection_date",{ascending:false}).limit(100);return e?error("No se pudo consultar la videoteca",503):reply({items:data})}
export async function POST(req:NextRequest){
 const a=await access();if(!a)return error("Acceso restringido",403);
 if(req.headers.get("origin")!==req.nextUrl.origin||!req.headers.get("content-type")?.includes("application/json"))return error("Origen o formato no autorizado",403);
 const raw=await req.text();if(raw.length>20000)return error("Datos demasiado extensos",413);
 let body:Record<string,unknown>;try{body=JSON.parse(raw);if(!body||typeof body!=="object")throw Error()}catch{return error("Datos inválidos")}
 if(body.action==="import"){
  if(body.confirm!==true)return error("Confirma la entrega aprobada");
  const row=parseDelivery(body.delivery);if(!row)return error("Entrega R0155 inválida. Selecciona el JSON oficial de la reflexión.");
  const existing=await a.db.from("daily_reflection_videos").select(fields).eq("reflection_date",row.reflection_date).maybeSingle();if(existing.error)return error("No se pudo comprobar la ficha",503);
  if(existing.data){const stored=existing.data;const identical=Object.entries(row).every(([k,v])=>stored[k as keyof typeof stored]===v);return identical?reply({ok:true,message:"La entrega ya está registrada; se conserva intacta."}):error("Ya existe una ficha diferente para esa fecha. No se ha sobrescrito.",409)}
  const saved=await a.db.from("daily_reflection_videos").insert({...row,status:"draft",updated_by:a.user.id}).select("reflection_date");return saved.error?error("No se pudo importar la ficha",409):reply({ok:true,message:"Reflexión importada. Pendiente del enlace."},201)
 }
 if(!validDate(body.date)||typeof body.version!=="string"||body.confirm!==true)return error("Fecha, versión o confirmación inválida");
 const {data:row,error:e}=await a.db.from("daily_reflection_videos").select(fields).eq("reflection_date",body.date).maybeSingle();if(e||!row)return error("Ficha no disponible",404);if(row.updated_at!==body.version)return error("La ficha cambió; recarga antes de continuar.",409);
 const now=new Date().toISOString();
 let patch:Record<string,unknown>;
 if(body.action==="publish"){
  const id=youtubeId(body.url);if(!id)return error("Pega un enlace válido de YouTube o Shorts.");
  try{const response=await fetch("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent("https://www.youtube.com/watch?v="+id),{cache:"no-store",signal:AbortSignal.timeout(8000)});if(!response.ok)return error("YouTube no confirmó que el video esté disponible para insertar.",422);const metadata=await response.json();if(typeof metadata.title!=="string"||typeof metadata.html!=="string"||!metadata.html.includes("/embed/"+id))return error("YouTube no confirmó la inserción del video.",422)}catch{return error("No se pudo verificar YouTube. No se publicó nada.",503)}
  patch={youtube_id:id,status:"published",published_at:row.published_at??now}
 }else if(body.action==="hide"&&row.status==="published"){patch={status:"hidden"}}else return error("Acción inválida");
 const result=await a.db.from("daily_reflection_videos").update({...patch,updated_at:now,updated_by:a.user.id}).eq("reflection_date",body.date).eq("updated_at",body.version).select("reflection_date");
 if(result.error||!result.data?.length)return error("No se pudo guardar el cambio; verifica que el enlace no esté duplicado.",409);
 return reply({ok:true,message:body.action==="publish"?"Video publicado en la revista.":"Video retirado de la revista."})
}
