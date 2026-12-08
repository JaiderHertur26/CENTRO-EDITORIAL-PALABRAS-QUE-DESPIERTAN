import {NextResponse} from "next/server";
import {verifyEditor} from "@/lib/supabase";
import {metaImpactStatus} from "@/lib/impact/meta-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer"};
export async function GET(){
 if(!await verifyEditor())return NextResponse.json({error:"No autorizado"},{status:403,headers});
 try{return NextResponse.json(await metaImpactStatus(),{headers});}
 catch{return NextResponse.json({error:"Estado no disponible"},{status:503,headers});}
}
