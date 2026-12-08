import {NextRequest,NextResponse} from "next/server";
import {verifyEditor} from "@/lib/supabase";
import {OFFICIAL_ORIGIN} from "@/lib/impact/deployment-boundary.mjs";
import {readMetaPage} from "@/lib/impact/meta-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer"};
export async function POST(request:NextRequest){
 if(!await verifyEditor()||request.nextUrl.origin!==OFFICIAL_ORIGIN||request.headers.get("origin")!==OFFICIAL_ORIGIN)return NextResponse.json({error:"No autorizado"},{status:403,headers});
 try{
  const end=new Date(),start=new Date(end.getTime()-7*86400000);
  return NextResponse.json(await readMetaPage(start.toISOString().slice(0,10),end.toISOString().slice(0,10)),{headers});
 }catch{return NextResponse.json({error:"Lectura no confirmada"},{status:503,headers});}
}
