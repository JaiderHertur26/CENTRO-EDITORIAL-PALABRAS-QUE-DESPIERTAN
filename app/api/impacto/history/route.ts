import {NextRequest,NextResponse} from "next/server";
import {verifyEditor,sessionClient} from "@/lib/supabase";
import {OFFICIAL_ORIGIN} from "@/lib/impact/deployment-boundary.mjs";
import {collectImpact} from "@/lib/impact/collector.mjs";
import {historyAnalysis} from "@/lib/impact/history.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=180;
const headers={"Cache-Control":"private,no-store"};
async function read(){
 const db=await sessionClient();if(!db)throw Error("SESSION");
 const [h,r]=await Promise.all([db.from("impact_history").select("platform,entity_key,period_key,observed_at,published_at,source,traffic,metrics").order("period_key",{ascending:false}).limit(600),db.from("impact_collection_runs").select("started_at,completed_at,trigger_kind,results").order("started_at",{ascending:false}).limit(1).maybeSingle()]);
 if(h.error||r.error)throw Error("HISTORY");
 return {analysis:historyAnalysis(h.data??[]),lastRun:r.data??null};
}
export async function GET(){if(!await verifyEditor())return NextResponse.json({error:"No autorizado"},{status:403,headers});
 try{return NextResponse.json(await read(),{headers});}catch{return NextResponse.json({error:"Historial no disponible"},{status:503,headers});}}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==OFFICIAL_ORIGIN||!await verifyEditor())return NextResponse.json({error:"No autorizado"},{status:403,headers});
 try{const result=await collectImpact("manual");return NextResponse.json({...await read(),result},{headers});}catch{return NextResponse.json({error:"Recopilación no confirmada"},{status:503,headers});}}
