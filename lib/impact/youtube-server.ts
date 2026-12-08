import "server-only";
import {withImpactOperation} from "./operation-lock.mjs";
import {randomUUID} from "node:crypto";
import {sessionClient,verifyEditor} from "@/lib/supabase";
import {YT_ORIGIN,authorizationUrl,exchangeAuthorization,refreshAuthorization,verifyChannel,queryChannel,queryEditorialVideo} from "./youtube-oauth.mjs";
import {sealGrant,openGrant} from "./credential-envelope.mjs";
import {connectionIntent,assertExpectedRevision} from "./connection-intent.mjs";
import {permitsProductionVault,safeVaultProbe} from "./deployment-boundary.mjs";

const config=()=>({clientId:process.env.IMPACT_YOUTUBE_CLIENT_ID||"",clientSecret:process.env.IMPACT_YOUTUBE_CLIENT_SECRET||"",channelId:process.env.IMPACT_YOUTUBE_CHANNEL_ID||""});
const key=()=>process.env.IMPACT_READ_VAULT_KEY||"";
export function youtubeImpactReady(){
 const c=config();
 return permitsProductionVault({vercelEnv:process.env.VERCEL_ENV,origin:YT_ORIGIN})&&process.env.IMPACT_YOUTUBE_ENABLED==="1"&&/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(c.clientId)&&!!c.clientSecret&&/^UC[A-Za-z0-9_-]{22}$/.test(c.channelId)&&/^[a-f0-9]{64}$/i.test(key());
}
async function context(){
 if(!youtubeImpactReady()||!await verifyEditor())throw Error("IMPACT_UNAVAILABLE");
 const db=await sessionClient();
 if(!db)throw Error("SESSION_UNAVAILABLE");
 return {db,c:config()};
}
export async function youtubeImpactLogin(state:string,verifier:string,mode:string){
 const {db,c}=await context();
 const existing=await db.from("impact_read_credentials").select("account_id,revision").eq("provider","youtube").maybeSingle();
 if(existing.error)throw Error("VAULT_UNAVAILABLE");
 const intent=connectionIntent(mode,existing.data,c.channelId);
 return {url:authorizationUrl(c,state,verifier),intent};
}
export async function registerYouTubeGrant(code:string,verifier:string,intent:string){
 const {db,c}=await context();
 return withImpactOperation(db,"youtube",async (markMutation:()=>void)=>{
 const existing=await db.from("impact_read_credentials").select("account_id,revision").eq("provider","youtube").maybeSingle();
 if(existing.error)throw Error("VAULT_UNAVAILABLE");
 assertExpectedRevision(intent,existing.data,c.channelId);
 markMutation();
 const grant=await exchangeAuthorization(c,code,verifier);
 await verifyChannel(c,grant.accessToken);
 const renewed=await refreshAuthorization(c,grant);
 await verifyChannel(c,renewed.accessToken);
 const revision=randomUUID(),envelope=sealGrant(renewed,key(),c.channelId,revision);
 if(intent==="new"){
  const result=await db.from("impact_read_credentials").insert({provider:"youtube",account_id:c.channelId,revision,envelope});
  if(result.error)throw Error("VAULT_WRITE");
 }else{
  const result=await db.from("impact_read_credentials").update({revision,envelope,updated_at:new Date().toISOString()}).eq("provider","youtube").eq("account_id",c.channelId).eq("revision",intent).select("revision").maybeSingle();
  if(result.error||result.data?.revision!==revision)throw Error("VAULT_CONFLICT");
 }
 });
}
async function readVerifiedGrant(){
 const {db,c}=await context();
 return withImpactOperation(db,"youtube",async (markMutation:()=>void)=>{
 const {data:r,error}=await db.from("impact_read_credentials").select("account_id,revision,envelope").eq("provider","youtube").maybeSingle();
 if(error||!r||r.account_id!==c.channelId)throw Error("VAULT_UNAVAILABLE");
 let grant=openGrant(r.envelope,key(),r.account_id,r.revision);
 if(!Number.isSafeInteger(grant.refreshExpiresAt)||grant.refreshExpiresAt<=Date.now())throw Error("RECONNECT_REQUIRED");
 if(!Number.isSafeInteger(grant.expiresAt)||grant.expiresAt<=Date.now()+120000){
  markMutation();
  grant=await refreshAuthorization(c,grant);
  await verifyChannel(c,grant.accessToken);
  const revision=randomUUID(),envelope=sealGrant(grant,key(),c.channelId,revision);
  const updated=await db.from("impact_read_credentials").update({revision,envelope,updated_at:new Date().toISOString()}).eq("provider","youtube").eq("account_id",c.channelId).eq("revision",r.revision).select("revision").maybeSingle();
  if(updated.error||updated.data?.revision!==revision)throw Error("VAULT_CONFLICT");
 }
 await verifyChannel(c,grant.accessToken);
 return {db,c,grant};
 });
}
export async function readYouTubeChannel(startDate:string,endDate:string){
 const {c,grant}=await readVerifiedGrant();
 return queryChannel(c,grant.accessToken,startDate,endDate);
}
export async function readYouTubeEditorialVideo(date:string){
 const {db,c,grant}=await readVerifiedGrant();
 const {data:row,error}=await db.from("daily_reflection_videos").select("reflection_date,youtube_id,status").eq("reflection_date",date).eq("status","published").maybeSingle();
 if(error||!row||row.reflection_date!==date||row.status!=="published"||typeof row.youtube_id!=="string"||!(/^[A-Za-z0-9_-]{11}$/.test(row.youtube_id)))throw Error("EDITORIAL_VIDEO_UNAVAILABLE");
 const report=await queryEditorialVideo(c,grant.accessToken,row.youtube_id);
 return {...report,reflectionDate:date};
}
export async function youtubeImpactStatus(){
 if(!await verifyEditor())throw Error("UNAUTHORIZED");
 if(!youtubeImpactReady())return {state:"disabled",liveVerified:false};
 const {db,c}=await context();
 const {data:r,error}=await db.from("impact_read_credentials").select("account_id,revision,envelope").eq("provider","youtube").maybeSingle();
 if(error)return {state:"vault_unavailable",liveVerified:false};
 if(!r)return {state:"not_connected",liveVerified:false};
 if(r.account_id!==c.channelId)return {state:"account_mismatch",liveVerified:false};
 try{
  const grant=openGrant(r.envelope,key(),r.account_id,r.revision);
  if(!Number.isSafeInteger(grant.expiresAt))return {state:"reconnect_required",liveVerified:false};
  if(!Number.isSafeInteger(grant.refreshExpiresAt)||grant.refreshExpiresAt<=Date.now())return {state:"reconnect_required",liveVerified:false};
  if(grant.refreshExpiresAt<=Date.now()+86400000)return {state:"reconnect_due",liveVerified:false};
  return {state:grant.expiresAt<=Date.now()+120000?"renewal_due":"stored_unverified",liveVerified:false};
 }catch{return {state:"reconnect_required",liveVerified:false};}
}
export async function impactVaultDiagnostic(){
 if(!await verifyEditor())throw Error("UNAUTHORIZED");
 const db=await sessionClient();
 if(!db)return safeVaultProbe(null);
 return safeVaultProbe(await db.from("impact_read_credentials").select("provider").limit(2));
}
export const impactOrigin=YT_ORIGIN;
