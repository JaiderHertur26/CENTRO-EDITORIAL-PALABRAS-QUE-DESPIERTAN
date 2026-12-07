import "server-only";
import {randomUUID} from "node:crypto";
import {sessionClient,verifyEditor} from "@/lib/supabase";
import {YT_ORIGIN,authorizationUrl,exchangeAuthorization,refreshAuthorization,verifyChannel,queryChannel} from "./youtube-oauth.mjs";
import {sealGrant,openGrant} from "./credential-envelope.mjs";

const config=()=>({clientId:process.env.IMPACT_YOUTUBE_CLIENT_ID||"",clientSecret:process.env.IMPACT_YOUTUBE_CLIENT_SECRET||"",channelId:process.env.IMPACT_YOUTUBE_CHANNEL_ID||""});
const key=()=>process.env.IMPACT_READ_VAULT_KEY||"";
export function youtubeImpactReady(){
 const c=config();
 return process.env.IMPACT_YOUTUBE_ENABLED==="1"&&/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(c.clientId)&&!!c.clientSecret&&/^UC[A-Za-z0-9_-]{22}$/.test(c.channelId)&&/^[a-f0-9]{64}$/i.test(key());
}
async function context(){
 if(!youtubeImpactReady()||!await verifyEditor())throw Error("IMPACT_UNAVAILABLE");
 const db=await sessionClient();
 if(!db)throw Error("SESSION_UNAVAILABLE");
 return {db,c:config()};
}
export async function youtubeImpactLogin(state:string,verifier:string){
 if(!youtubeImpactReady())throw Error("IMPACT_UNAVAILABLE");
 const {db,c}=await context();
 const existing=await db.from("impact_read_credentials").select("revision").eq("provider","youtube").maybeSingle();
 if(existing.error||existing.data)throw Error("EXISTING_OR_UNAVAILABLE");
 return authorizationUrl(c,state,verifier);
}
export async function registerYouTubeGrant(code:string,verifier:string){
 const {db,c}=await context();
 const existing=await db.from("impact_read_credentials").select("revision").eq("provider","youtube").maybeSingle();
 if(existing.error||existing.data)throw Error("EXISTING_OR_UNAVAILABLE");
 const grant=await exchangeAuthorization(c,code,verifier);
 await verifyChannel(c,grant.accessToken);
 // Verify that the actual refresh token works before persisting the initial record.
 const renewed=await refreshAuthorization(c,grant);
 await verifyChannel(c,renewed.accessToken);
 const revision=randomUUID(),envelope=sealGrant(renewed,key(),c.channelId,revision);
 const result=await db.from("impact_read_credentials").insert({provider:"youtube",account_id:c.channelId,revision,envelope});
 if(result.error)throw Error("VAULT_WRITE");
}
export async function readYouTubeChannel(startDate:string,endDate:string){
 const {db,c}=await context();
 const {data:r,error}=await db.from("impact_read_credentials").select("account_id,revision,envelope").eq("provider","youtube").maybeSingle();
 if(error||!r||r.account_id!==c.channelId)throw Error("VAULT_UNAVAILABLE");
 let grant=openGrant(r.envelope,key(),r.account_id,r.revision);
 if(!Number.isSafeInteger(grant.expiresAt)||grant.expiresAt<=Date.now()+120000){
  grant=await refreshAuthorization(c,grant);
  await verifyChannel(c,grant.accessToken);
  const revision=randomUUID(),envelope=sealGrant(grant,key(),c.channelId,revision);
  const updated=await db.from("impact_read_credentials").update({revision,envelope,updated_at:new Date().toISOString()}).eq("provider","youtube").eq("account_id",c.channelId).eq("revision",r.revision).select("revision").maybeSingle();
  if(updated.error||updated.data?.revision!==revision)throw Error("VAULT_CONFLICT");
 }
 await verifyChannel(c,grant.accessToken);
 return queryChannel(c,grant.accessToken,startDate,endDate);
}
export const impactOrigin=YT_ORIGIN;
