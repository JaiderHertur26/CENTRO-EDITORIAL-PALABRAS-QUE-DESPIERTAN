import {NextRequest,NextResponse} from "next/server";
import {verifyEditor} from "@/lib/supabase";
import {OFFICIAL_ORIGIN} from "@/lib/impact/deployment-boundary.mjs";
import {readMetaPage,readMetaLatestInstagramReel} from "@/lib/impact/meta-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer"};
export async function POST(request:NextRequest){
 if(!await verifyEditor()||request.nextUrl.origin!==OFFICIAL_ORIGIN||request.headers.get("origin")!==OFFICIAL_ORIGIN)return NextResponse.json({error:"No autorizado"},{status:403,headers});
 try{
  const platforms=request.nextUrl.searchParams.getAll("platform");
  if(platforms.length>1||platforms.length===1&&platforms[0]!=="instagram")return NextResponse.json({error:"Plataforma no admitida"},{status:400,headers});
  if(platforms.length===1)return NextResponse.json(await readMetaLatestInstagramReel(),{headers});
  const end=new Date(),start=new Date(end.getTime()-7*86400000);
  return NextResponse.json(await readMetaPage(start.toISOString().slice(0,10),end.toISOString().slice(0,10)),{headers});
 }catch(e){const msg=e instanceof Error?e.message:"";const reason=/^META_(OAUTH_(CONFIG|NETWORK|HTTP_[1-5][0-9]{2}|SCHEMA|RESPONSE|TOKEN)|GRANT_(CONFIG|IDENTITY|SCOPE|EXPIRY_UNVERIFIED|EXPIRED|ASSETS_UNVERIFIED|ASSET_MISMATCH)|CONFIG|HTTP_[1-5][0-9]{2}|RESPONSE|PERMISSION_SCHEMA|SCOPE_MISMATCH|ASSET_MISMATCH|PAGE_TOKEN_MISMATCH|VAULT_(WRITE|CONFLICT|UNAVAILABLE)|ACCOUNT_MISMATCH|IMPACT_UNAVAILABLE|RECONNECT_REQUIRED|DATE_RANGE)$/.test(msg)?msg:"META_READ_UNCONFIRMED";console.warn("impact_meta_report_rejected",reason);return NextResponse.json({error:"Lectura no confirmada",reason},{status:503,headers});}
}
