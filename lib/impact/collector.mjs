import 'server-only';
import postgres from 'postgres';
import {randomUUID,X509Certificate} from 'node:crypto';
import {youtubeImpactReady} from './youtube-server';
import {metaImpactReady} from './meta-server';
import {openGrant,sealGrant} from './credential-envelope.mjs';
import {openMetaGrant} from './meta-envelope.mjs';
import {refreshAuthorization,verifyChannel,queryChannel,queryEditorialVideo,pacificDay} from './youtube-oauth.mjs';
import {inspectMetaAuthorization} from './meta-authorization.mjs';
import {createMetaReadClient} from './meta-read.mjs';
import {historyRows} from './history.mjs';
const project='lwuzkjvolxwkxdyafcjv',role='pqd_impact_collector';
let rootCA;
async function supabaseCA(){
 if(rootCA)return rootCA;
 // Official Supabase public root, retrieved over authenticated HTTPS.
 // Never trust certificates offered by the database itself or disable TLS validation.
 const urls=['https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt','https://supabase.com/prod-ca-2021.crt'];
 for(const url of urls)try{
  const r=await fetch(url,{cache:'force-cache',redirect:'error',signal:AbortSignal.timeout(6000)});
  if(!r.ok)continue;
  const pem=(await r.text()).trim();
  if(pem.length>12000||!pem.startsWith('-----BEGIN CERTIFICATE-----'))continue;
  const cert=new X509Certificate(pem);
  if(!cert.ca||!cert.subject.includes('Supabase Root 2021 CA')||cert.subject!==cert.issuer||!cert.verify(cert.publicKey)||Date.parse(cert.validTo)<=Date.now())continue;
  rootCA=pem;return rootCA;
 }catch{/* refuse an unverified certificate */}
 throw Error('SUPABASE_CA_UNAVAILABLE');
}
async function connect(){
 if(process.env.VERCEL_ENV!=='production'||!(/^[0-9a-f]{64}$/.test(process.env.IMPACT_COLLECTOR_DB_PASSWORD??'')))throw Error('COLLECTOR_DISABLED');
 // Use only the project's known Supabase region and its official hosts.
 const ca=await supabaseCA();
 const candidates=[['aws-1-us-west-2.pooler.supabase.com',6543,role+'.'+project],['aws-0-us-west-2.pooler.supabase.com',6543,role+'.'+project],['db.'+project+'.supabase.co',5432,role]];
 for(const [host,port,username] of candidates){
  const db=postgres({host,port,username,password:process.env.IMPACT_COLLECTOR_DB_PASSWORD,database:'postgres',ssl:{ca,rejectUnauthorized:true,servername:host},prepare:false,max:2,connect_timeout:6,idle_timeout:30,onnotice:()=>{}});
  try{const [r]=await db`select current_user as role`;if(r?.role!==role)throw Error('COLLECTOR_ROLE');return db;}catch(e){const code=typeof e?.code==='string'&&/^[A-Z0-9_]{1,50}$/.test(e.code)?e.code:'NO_CODE';console.warn('impact_db_candidate',host,code);await db.end({timeout:1}).catch(()=>{});}
 }
 throw Error('COLLECTOR_DB_UNAVAILABLE');
}
async function youtubeRead(db,start,end,trigger){
 if(!youtubeImpactReady())throw Error('YOUTUBE_DISABLED');
 const c={clientId:process.env.IMPACT_YOUTUBE_CLIENT_ID,clientSecret:process.env.IMPACT_YOUTUBE_CLIENT_SECRET,channelId:process.env.IMPACT_YOUTUBE_CHANNEL_ID},key=process.env.IMPACT_READ_VAULT_KEY;
 // Only the confirmed timed-out commissioning run may be reconciled by a scheduled run.
 const [existing]=await db`select lock_id from public.impact_operation_locks where provider='youtube'`;
 const recovery=trigger==='scheduled'&&existing?.lock_id==='291d33cb-6f97-4549-aba9-1e10e4085be4';
 const lock=recovery?existing.lock_id:randomUUID();
 if(!recovery)await db`insert into public.impact_operation_locks(provider,lock_id) values('youtube',${lock})`;
 let mutation=recovery,complete=false,grant;
 try{
  const [r]=await db`select account_id,revision,envelope from public.impact_read_credentials where provider='youtube'`;
  if(!r||r.account_id!==c.channelId)throw Error('YOUTUBE_ACCOUNT');
  grant=openGrant(r.envelope,key,r.account_id,r.revision);
  if(!Number.isSafeInteger(grant.refreshExpiresAt)||grant.refreshExpiresAt<=Date.now())throw Error('YOUTUBE_RECONNECT_REQUIRED');
  if(recovery||!Number.isSafeInteger(grant.expiresAt)||grant.expiresAt<=Date.now()+120000){
   mutation=true;
   grant=await refreshAuthorization(c,grant);await verifyChannel(c,grant.accessToken);
   const revision=randomUUID(),envelope=sealGrant(grant,key,c.channelId,revision);
   const updated=await db`update public.impact_read_credentials set revision=${revision},envelope=${envelope},updated_at=now() where provider='youtube' and account_id=${c.channelId} and revision=${r.revision} returning revision`;
   if(updated.length!==1||updated[0].revision!==revision)throw Error('YOUTUBE_VAULT_CONFLICT');
  }
  await verifyChannel(c,grant.accessToken);complete=true;
 }finally{
  if(complete||!mutation){const released=await db`delete from public.impact_operation_locks where provider='youtube' and lock_id=${lock} returning lock_id`;if(released.length!==1)throw Error('YOUTUBE_LOCK_RELEASE');}
 }
 const youtube=await queryChannel(c,grant.accessToken,start,end);
 let videos=[];
 try{
  const items=await db`select youtube_id from public.daily_reflection_videos where status='published' and published_at>=now()-interval '8 days' order by published_at desc limit 3`;
  const data=await Promise.allSettled(items.map(r=>queryEditorialVideo(c,grant.accessToken,r.youtube_id)));
  videos=data.filter(x=>x.status==='fulfilled').map(x=>x.value);
 }catch{/* Keep confirmed channel data even if a video is unavailable. */}
 return {youtube,videos};
}
async function metaRead(db,start,end){
 if(!metaImpactReady())throw Error('META_DISABLED');
 const c={appId:process.env.IMPACT_META_APP_ID,appSecret:process.env.IMPACT_META_APP_SECRET,configId:process.env.IMPACT_META_CONFIG_ID,pageId:'943474758856762',instagramId:'17841404414764662',username:'palabrasquedespiertan'};
 const [r]=await db`select account_id,instagram_id,revision,envelope from public.impact_meta_read_credentials where provider='meta'`;
 if(!r||r.account_id!==c.pageId||r.instagram_id!==c.instagramId)throw Error('META_ACCOUNT');
 const g=openMetaGrant(r.envelope,process.env.IMPACT_META_VAULT_KEY,c,r.revision);
 if(!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=Date.now())throw Error('META_RECONNECT_REQUIRED');
 await inspectMetaAuthorization(c,g.accessToken,fetch,Date.now(),g.expiresAt);
 const client=createMetaReadClient(c,g.accessToken);
 const [facebook,instagram]=await Promise.allSettled([client.facebookPage(start,end),client.recentInstagramReels()]);
 return {facebook:facebook.status==='fulfilled'?facebook.value:undefined,instagram:instagram.status==='fulfilled'?instagram.value:[]};
}
async function save(db,rows){
 for(const r of rows)await db`insert into public.impact_history(platform,entity_key,period_key,observed_at,published_at,source,traffic,metrics) values(${r.platform},${r.entity_key},${r.period_key},${r.observed_at},${r.published_at},'official-api','all',${db.json(r.metrics)}) on conflict(platform,entity_key,period_key) do update set observed_at=excluded.observed_at,metrics=impact_history.metrics||excluded.metrics`;
}
export async function collectImpact(trigger){
 if(!['scheduled','manual'].includes(trigger))throw Error('COLLECTOR_TRIGGER');
 const db=await connect();
 try{
  const [run]=await db`insert into public.impact_collection_runs(trigger_kind) values(${trigger}) on conflict do nothing returning run_id`;
  if(!run)return {skipped:true,reason:'already_scheduled_today'};
  const now=new Date(),start=new Date(now.getTime()-15*86400000).toISOString().slice(0,10),end=now.toISOString().slice(0,10),pacific=pacificDay(now.getTime());
  const statuses={youtube:{status:'unavailable',rows:0},facebook:{status:'unavailable',rows:0},instagram:{status:'unavailable',rows:0}};
  try{
   const persist=async data=>{const rows=historyRows(data,new Date().toISOString(),pacific);for(const p of Object.keys(statuses)){const part=rows.filter(r=>r.platform===p);if(part.length){await save(db,part);statuses[p]={status:'confirmed',rows:part.length};}}};
   const results=await Promise.allSettled([youtubeRead(db,start,pacific,trigger).then(persist),metaRead(db,start,end).then(persist)]);
   for(let i=0;i<results.length;i++)if(results[i].status==='rejected')console.warn('impact_collection_provider_failed',i, String(results[i].reason?.message||'').match(/^[A-Z0-9_]{1,60}$/)?.[0]||'UNAVAILABLE');
   await db`update public.impact_collection_runs set completed_at=now(),results=${db.json(statuses)} where run_id=${run.run_id}`;
   return {runId:run.run_id,results:statuses,confirmed:Object.values(statuses).filter(s=>s.status==='confirmed').length};
  }catch{
   await db`update public.impact_collection_runs set completed_at=now(),results=${db.json(statuses)} where run_id=${run.run_id}`.catch(()=>{});
   throw Error('COLLECTION_INCOMPLETE');
  }
 }finally{await db.end({timeout:2});}
}
