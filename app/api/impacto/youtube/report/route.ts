import {NextRequest,NextResponse} from "next/server";
import {verifyEditor} from "@/lib/supabase";
import {impactOrigin,readYouTubeChannel} from "@/lib/impact/youtube-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer"};
 if(!await verifyEditor()||request.headers.get("origin")!==impactOrigin)return NextResponse.json({error:"No autorizado"},{status:403,headers});
 try{
  const end=new Date(),start=new Date(end.getTime()-7*86400000);
  const result=await readYouTubeChannel(start.toISOString().slice(0,10),end.toISOString().slice(0,10));
  return NextResponse.json(result,{headers});
 }catch{return NextResponse.json({error:"Lectura no confirmada"},{status:503,headers});}
}
