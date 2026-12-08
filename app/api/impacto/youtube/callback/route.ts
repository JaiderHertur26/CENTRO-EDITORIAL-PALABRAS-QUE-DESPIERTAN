import {NextRequest,NextResponse} from "next/server";
import {timingSafeEqual} from "node:crypto";
import {verifyEditor} from "@/lib/supabase";
import {impactOrigin,registerYouTubeGrant} from "@/lib/impact/youtube-server";
import {decodeIntent} from "@/lib/impact/connection-intent.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function finish(status:number,result:string){
 const res=status===200?NextResponse.redirect(new URL("/integraciones/impacto",impactOrigin),303):NextResponse.json({result,publishingEnabled:false},{status,headers:{"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex,nofollow"}});
 res.headers.set("Cache-Control","private,no-store");
 res.headers.set("Referrer-Policy","no-referrer");
 res.headers.set("X-Robots-Tag","noindex,nofollow");
 res.cookies.set("pqd_impact_yt_state","",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/impacto/youtube",maxAge:0});
 return res;
}
export async function GET(request:NextRequest){
 const user=await verifyEditor();
 if(!user||request.nextUrl.origin!==impactOrigin)return finish(403,"no_autorizado");
 const q=request.nextUrl.searchParams;
 const data=decodeIntent(request.cookies.get("pqd_impact_yt_state")?.value);
 const received=q.get("state")||"";
 if(!data||data.owner!==user.id||!(/^[a-f0-9]{64}$/.test(received))||!timingSafeEqual(Buffer.from(data.state,"hex"),Buffer.from(received,"hex"))||q.has("access_token")||q.getAll("state").length!==1)return finish(403,"estado_invalido");
 if(q.has("error"))return finish(400,"cancelado");
 if(q.getAll("code").length!==1)return finish(400,"codigo_invalido");
 try{await registerYouTubeGrant(q.get("code")||"",data.verifier,data.intent);return finish(200,"autorizacion_verificada");}catch{return finish(503,"autorizacion_no_confirmada");}
}
