import "server-only";
import {sessionClient,verifyEditor} from "@/lib/supabase";
import {summarizeLocks} from "./lock-diagnostic.mjs";
export async function impactLockDiagnostic(){
 if(!await verifyEditor())throw Error("UNAUTHORIZED");
 const db=await sessionClient();
 if(!db)return summarizeLocks(null);
 return summarizeLocks(await db.from("impact_operation_locks").select("provider,created_at").limit(3));
}
