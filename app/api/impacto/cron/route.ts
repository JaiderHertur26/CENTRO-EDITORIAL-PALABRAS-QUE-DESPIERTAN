import {NextRequest,NextResponse} from "next/server";
import {timingSafeEqual} from "node:crypto";
import {collectImpact} from "@/lib/impact/collector.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=180;
const headers={"Cache-Control":"private,no-store"};
export async function GET(request:NextRequest){
 const secret=process.env.CRON_SECRET||"",actual=request.headers.get("authorization")||"",expected="Bearer "+secret;
 if(process.env.VERCEL_ENV!=="production"||!(/^[a-f0-9]{64}$/.test(secret))||Buffer.byteLength(actual)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(actual),Buffer.from(expected)))return NextResponse.json({error:"No autorizado"},{status:401,headers});
 try{const r=await collectImpact("scheduled");return NextResponse.json(r,{headers,status:r.skipped||r.confirmed===3?200:503});}
 catch{console.warn("impact_collector_unavailable");return NextResponse.json({error:"Recopilación no confirmada"},{status:503,headers});}
}
