import "server-only";
import {sessionClient,verifyEditor} from "@/lib/supabase";
import {safeVaultProbe} from "./deployment-boundary.mjs";
export async function metaVaultDiagnostic(){
 if(!await verifyEditor())throw Error("UNAUTHORIZED");
 const db=await sessionClient();
 if(!db)return safeVaultProbe(null,"meta");
 return safeVaultProbe(await db.from("impact_meta_read_credentials").select("provider").limit(2),"meta");
}
