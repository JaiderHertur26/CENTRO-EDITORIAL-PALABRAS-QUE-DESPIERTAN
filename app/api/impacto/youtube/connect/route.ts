import {NextRequest,NextResponse} from "next/server";
import {randomBytes} from "node:crypto";
import {verifyEditor} from "@/lib/supabase";
import {impactOrigin,youtubeImpactLogin,youtubeImpactReady} from "@/lib/impact/youtube-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer"};
 const user=await verifyEditor();
 if(!user||request.headers.get("origin")!==impactOrigin)return NextResponse.json({error:"No autorizado"},{status:403,headers});
 if(!youtubeImpactReady())return NextResponse.json({error:"Conexion no habilitada"},{status:503,headers});
 const state=randomBytes(32).toString("hex"),verifier=randomBytes(48).toString("base64url");
 let target:URL;
 try{target=await youtubeImpactLogin(state,verifier);}catch{return NextResponse.json({error:"Conexion existente o almacen no disponible"},{status:503,headers});}
 const res=NextResponse.redirect(target,303);
 for(const [k,v] of Object.entries(headers))res.headers.set(k,v);
 res.cookies.set("pqd_impact_yt_state",state+"."+verifier+"."+user.id,{httpOnly:true,secure:true,sameSite:"lax",path:"/api/impacto/youtube",maxAge:600});
 return res;
}
