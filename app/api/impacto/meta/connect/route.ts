import {NextRequest,NextResponse} from "next/server";
import {randomBytes} from "node:crypto";
import {verifyEditor} from "@/lib/supabase";
import {OFFICIAL_ORIGIN} from "@/lib/impact/deployment-boundary.mjs";
import {metaImpactReady,metaImpactLogin,metaImpactKey} from "@/lib/impact/meta-server";
import {signOAuthState} from "@/lib/impact/oauth-state.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex,nofollow"};
export async function POST(request:NextRequest){
 const user=await verifyEditor();
 if(!user||request.nextUrl.origin!==OFFICIAL_ORIGIN||request.headers.get("origin")!==OFFICIAL_ORIGIN)return NextResponse.json({error:"No autorizado"},{status:403,headers});
 if(!metaImpactReady())return NextResponse.json({error:"Conexion deshabilitada"},{status:503,headers});
 const modes=request.nextUrl.searchParams.getAll("mode");
 if(modes.length>1||modes.length===1&&!["connect","reconnect"].includes(modes[0]))return NextResponse.json({error:"Operacion invalida"},{status:400,headers});
 try{
  const state=randomBytes(32).toString("hex"),{url,intent}=await metaImpactLogin(state,modes[0]||"connect");
  const response=NextResponse.redirect(url,303);
  for(const [k,v] of Object.entries(headers))response.headers.set(k,v);
  response.cookies.set("pqd_impact_meta_state",signOAuthState("meta",{state,owner:user.id,intent,verifier:null},metaImpactKey()),{httpOnly:true,secure:true,sameSite:"lax",path:"/api/impacto/meta",maxAge:600});
  return response;
 }catch{return NextResponse.json({error:"Conexion no confirmada"},{status:503,headers});}
}
