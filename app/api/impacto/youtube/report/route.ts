import {NextRequest,NextResponse} from "next/server";
import {verifyEditor} from "@/lib/supabase";
import {impactOrigin,readYouTubeChannel,readYouTubeEditorialVideo} from "@/lib/impact/youtube-server";
import {validDate} from "@/lib/video-editorial";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer"};
 if(!await verifyEditor()||request.headers.get("origin")!==impactOrigin)return NextResponse.json({error:"No autorizado"},{status:403,headers});
 const dates=request.nextUrl.searchParams.getAll("date");
 if(dates.length>1||dates.length===1&&!validDate(dates[0]))return NextResponse.json({error:"Fecha editorial inválida"},{status:400,headers});
 try{
  if(dates.length===1)return NextResponse.json(await readYouTubeEditorialVideo(dates[0]),{headers});
  const end=new Date(),start=new Date(end.getTime()-7*86400000);
  const result=await readYouTubeChannel(start.toISOString().slice(0,10),end.toISOString().slice(0,10));
  return NextResponse.json(result,{headers});
 }catch{return NextResponse.json({error:"Lectura no confirmada"},{status:503,headers});}
}
