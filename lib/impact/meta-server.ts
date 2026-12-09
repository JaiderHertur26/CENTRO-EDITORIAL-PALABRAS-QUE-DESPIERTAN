import "server-only";
import {withImpactOperation} from "./operation-lock.mjs";
import {randomUUID} from "node:crypto";
import {sessionClient,verifyEditor} from "@/lib/supabase";
import {permitsMetaActivation} from "./meta-activation.mjs";
import {metaImpactAuthorizationUrl,exchangeMetaAuthorization,inspectMetaAuthorization} from "./meta-authorization.mjs";
import {createMetaReadClient} from "./meta-read.mjs";
import {sealMetaGrant,openMetaGrant} from "./meta-envelope.mjs";
import {connectionIntent,assertExpectedRevision} from "./connection-intent.mjs";
const cfg=()=>({appId:process.env.IMPACT_META_APP_ID||"",appSecret:process.env.IMPACT_META_APP_SECRET||"",configId:process.env.IMPACT_META_CONFIG_ID||"",pageId:"943474758856762",instagramId:"17841404414764662",username:"palabrasquedespiertan"});
export const metaImpactKey=()=>process.env.IMPACT_META_VAULT_KEY||"";
export function metaImpactReady(){
 const c=cfg(),publishing=process.env.META_APP_ID||"";
 return permitsMetaActivation({vercelEnv:process.env.VERCEL_ENV,enabled:process.env.IMPACT_META_ENABLED,appId:c.appId,publishingAppId:publishing,configId:c.configId,secretConfigured:c.appSecret.length>=16,vaultKey:metaImpactKey(),youtubeKey:process.env.IMPACT_READ_VAULT_KEY});
}
async function context(){
 if(!metaImpactReady()||!await verifyEditor())throw Error("META_IMPACT_UNAVAILABLE");
 const db=await sessionClient();if(!db)throw Error("SESSION_UNAVAILABLE");
 return {db,c:cfg()};
}
async function record(db:NonNullable<Awaited<ReturnType<typeof sessionClient>>>,c:ReturnType<typeof cfg>,withEnvelope=false){
 const r=await db.from("impact_meta_read_credentials").select(withEnvelope?"account_id,instagram_id,revision,envelope":"account_id,instagram_id,revision").eq("provider","meta").maybeSingle();
 if(r.error)throw Error("META_VAULT_UNAVAILABLE");
 const row=r.data as unknown as {account_id:string;instagram_id:string;revision:string;envelope?:string}|null;
 if(row&&(row.account_id!==c.pageId||row.instagram_id!==c.instagramId))throw Error("META_ACCOUNT_MISMATCH");
 return row;
}
export async function metaImpactLogin(state:string,mode:string){
 const {db,c}=await context();const r=await record(db,c);
 return {url:metaImpactAuthorizationUrl(c,state),intent:connectionIntent(mode,r,c.pageId)};
}
export async function registerMetaImpactGrant(code:string,intent:string){
 const {db,c}=await context();
 return withImpactOperation(db,"meta",async (markMutation:()=>void)=>{
 const r=await record(db,c);
 assertExpectedRevision(intent,r,c.pageId);
 markMutation();
 const grant=await exchangeMetaAuthorization(c,code);
 const revision=randomUUID(),envelope=sealMetaGrant(grant,metaImpactKey(),c,revision);
 const values={provider:"meta",account_id:c.pageId,instagram_id:c.instagramId,revision,envelope};
 if(intent==="new"){
  const saved=await db.from("impact_meta_read_credentials").insert(values);
  if(saved.error)throw Error("META_VAULT_WRITE");
 }else{
  const saved=await db.from("impact_meta_read_credentials").update({revision,envelope,updated_at:new Date().toISOString()}).eq("provider","meta").eq("account_id",c.pageId).eq("instagram_id",c.instagramId).eq("revision",intent).select("revision").maybeSingle();
  if(saved.error||saved.data?.revision!==revision)throw Error("META_VAULT_CONFLICT");
 }
 });
}
export async function metaImpactStatus(){
 if(!await verifyEditor())throw Error("UNAUTHORIZED");
 if(!metaImpactReady())return {state:"disabled",liveVerified:false};
 try{
  const {db,c}=await context(),r=await record(db,c,true);
  if(!r)return {state:"not_connected",liveVerified:false};
  const g=openMetaGrant(r.envelope,metaImpactKey(),c,r.revision);
  if(!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=Date.now())return {state:"reconnect_required",liveVerified:false};
  return {state:g.expiresAt<=Date.now()+86400000?"reconnect_due":"stored_unverified",liveVerified:false};
 }catch{return {state:"unavailable",liveVerified:false};}
}
async function verifiedMetaClient(){
 const {db,c}=await context(),r=await record(db,c,true);
 if(!r)throw Error("META_VAULT_UNAVAILABLE");
 const g=openMetaGrant(r.envelope,metaImpactKey(),c,r.revision);
 if(!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=Date.now())throw Error("META_RECONNECT_REQUIRED");
 await inspectMetaAuthorization(c,g.accessToken,fetch,Date.now(),g.expiresAt);
 return createMetaReadClient(c,g.accessToken);
}
export async function readMetaPage(startDate:string,endDate:string){
 return (await verifiedMetaClient()).facebookPage(startDate,endDate);
}
export async function readMetaLatestInstagramReel(){
 return (await verifiedMetaClient()).latestInstagramReel();
}
