// R004: metadata only. Never receives or stores access or refresh tokens.
import {readiness} from './measurement.mjs';
const isId=(platform,value)=>typeof value==='string'&&(platform==='youtube'?/^UC[A-Za-z0-9_-]{22}$/:/^\d{5,30}$/).test(value);
const validTime=n=>Number.isSafeInteger(n)&&n>0;
const noSecretKeys=new Set(['platform','expectedAccountId','verifiedAccountId','scopes','expiresAt','refreshExpiresAt','checkedAt','credentialAvailable','refreshVerifiedAt','liveReadAt','liveReadStatus','source']);
export function connectionHealth(meta,now=Date.now()){
 if(!meta||typeof meta!=='object'||Object.keys(meta).some(k=>!noSecretKeys.has(k))||!validTime(now)||!['instagram','facebook','youtube'].includes(meta.platform))throw Error('HEALTH_METADATA');
 const p=meta.platform;
 const same=isId(p,meta.expectedAccountId)&&meta.expectedAccountId===meta.verifiedAccountId;
 const r=readiness(p,same,meta.scopes,meta.expiresAt,now);
 const base={platform:p,missing:r.missing,automaticPublication:false,automaticSpend:false,learningAllowed:false};
 if(r.state!=='eligible_for_read_test')return {...base,state:r.state,automaticReadAllowed:false};
 if(meta.credentialAvailable!==true)return {...base,state:'credential_unavailable',automaticReadAllowed:false};
 const recent=t=>validTime(t)&&t<=now&&now-t<=24*3600000;
 if(meta.source!=='official-api'||!recent(meta.checkedAt)||!recent(meta.liveReadAt)||meta.liveReadStatus!=='numeric_data')return {...base,state:'live_read_unverified',automaticReadAllowed:false};
 // Access tokens are short-lived; distinguish access expiry from authorization expiry.
 if(meta.platform==='youtube'){
  if(!validTime(meta.refreshExpiresAt))return {...base,state:'refresh_expiry_unverified',automaticReadAllowed:false};
  if(meta.refreshExpiresAt<=now)return {...base,state:'reconnect_required',automaticReadAllowed:false};
  if(meta.refreshExpiresAt-now<=24*3600000)return {...base,state:'reconnect_due',automaticReadAllowed:false};
  if(meta.expiresAt-now<=120000)return {...base,state:'renewal_due',automaticReadAllowed:false};
 }else if(meta.expiresAt-now<=24*3600000)return {...base,state:'renewal_due',automaticReadAllowed:false};
 if(!recent(meta.refreshVerifiedAt))return {...base,state:'renewal_unverified',automaticReadAllowed:false};
 return {...base,state:'ready_for_controlled_read',automaticReadAllowed:true};
}
const pageMetrics=new Set(['page_media_view','page_total_media_view_unique']);
export function parseFacebookPageDaily(metric,body){
 if(!pageMetrics.has(metric))throw Error('PAGE_METRIC');
 const base={platform:'facebook',level:'page',metric,period:'day',traffic:'all',eligibleForVideoLearning:false};
 if(body?.error||!Array.isArray(body?.data))return {...base,status:'unavailable',observations:[]};
 const rows=body.data.filter(r=>r?.name===metric&&r.period==='day');
 if(rows.length!==1||!Array.isArray(rows[0].values)||!rows[0].values.length)return {...base,status:'unavailable',observations:[]};
 const observations=[],seen=new Set();
 for(const r of rows[0].values){
  const t=r?.end_time;
  if(typeof t!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:?\d{2})$/.test(t)||!Number.isFinite(Date.parse(t)))return {...base,status:'invalid',observations:[]};
  const endTime=new Date(t).toISOString();
  if(seen.has(endTime))return {...base,status:'invalid',observations:[]};
  seen.add(endTime);
  const value=Number.isSafeInteger(r.value)&&r.value>=0?r.value:null;
  observations.push({endTime,sourceEndTime:t,value,status:value===null?'unavailable':'available'});
 }
 observations.sort((a,b)=>a.endTime.localeCompare(b.endTime));
 return {...base,status:observations.some(r=>r.value!==null)?'reported_periods_only':'unavailable',observations};
}
