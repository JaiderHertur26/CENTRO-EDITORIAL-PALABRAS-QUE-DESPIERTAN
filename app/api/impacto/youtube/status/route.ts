import {NextResponse} from "next/server";
import {verifyEditor} from "@/lib/supabase";
import {youtubeImpactStatus} from "@/lib/impact/youtube-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex,nofollow"};
export async function GET(){
 if(!await verifyEditor())return NextResponse.json({error:"No autorizado"},{status:403,headers});
 try{return NextResponse.json(await youtubeImpactStatus(),{headers});}
 catch{return NextResponse.json({state:"unavailable",liveVerified:false},{status:503,headers});}
}
