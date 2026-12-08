import {NextRequest,NextResponse} from "next/server";
import {verifyEditor} from "@/lib/supabase";
import {OFFICIAL_ORIGIN} from "@/lib/impact/deployment-boundary.mjs";
import {metaImpactReady,metaImpactKey,registerMetaImpactGrant} from "@/lib/impact/meta-server";
import {verifyOAuthState} from "@/lib/impact/oauth-state.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function finish(status:number,result:string){
 const res=status===200?NextResponse.redirect(new URL("/integraciones/impacto",OFFICIAL_ORIGIN),303):NextResponse.json({result},{status});
 res.headers.set("Cache-Control","private,no-store");
 res.headers.set("Referrer-Policy","no-referrer");
 res.headers.set("X-Robots-Tag","noindex,nofollow");
 res.cookies.set("pqd_impact_meta_state","",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/impacto/meta",maxAge:0});
 return res;
}
export async function GET(request:NextRequest){
 const user=await verifyEditor();
 if(!user||request.nextUrl.origin!==OFFICIAL_ORIGIN)return finish(403,"no_autorizado");
 if(!metaImpactReady())return finish(503,"deshabilitado");
 const q=request.nextUrl.searchParams;
 const data=verifyOAuthState("meta",request.cookies.get("pqd_impact_meta_state")?.value,metaImpactKey(),user.id,q.get("state")||"");
 if(!data||q.getAll("state").length!==1||q.has("access_token"))return finish(403,"estado_invalido");
 if(q.has("error"))return finish(400,"cancelado");
 if(q.getAll("code").length!==1)return finish(400,"codigo_invalido");
 try{await registerMetaImpactGrant(q.get("code")||"",data.intent);return finish(200,"autorizacion_verificada");}
 catch(e){
  const message=e instanceof Error?e.message:"";
  const reason=/^(META_(OAUTH_(CONFIG|NETWORK|HTTP_[1-5][0-9]{2}|SCHEMA|RESPONSE|TOKEN)|GRANT_(CONFIG|IDENTITY|SCOPE|EXPIRY_UNVERIFIED|EXPIRED|ASSETS_UNVERIFIED|ASSET_MISMATCH)|CONFIG|HTTP_[1-5][0-9]{2}|RESPONSE|PERMISSION_SCHEMA|SCOPE_MISMATCH|ASSET_MISMATCH|PAGE_TOKEN_MISMATCH|VAULT_(WRITE|CONFLICT|UNAVAILABLE)|ACCOUNT_MISMATCH|IMPACT_UNAVAILABLE)|IMPACT_(OPERATION_BUSY|LOCK_UNAVAILABLE|LOCK_RELEASE_UNCONFIRMED)|SESSION_UNAVAILABLE)$/.test(message)?message:"UNKNOWN";
  console.warn("impact_meta_callback_rejected",reason);
  return finish(503,"autorizacion_no_confirmada:"+reason);
 }
}
