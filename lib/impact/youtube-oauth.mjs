// OAuth authorization-code protocol for the separate read-only YouTube integration.
// Only import from server-side code. No browser-session extraction.
import {createHash} from 'node:crypto';
export const YT_SCOPES=Object.freeze(['https://www.googleapis.com/auth/yt-analytics.readonly','https://www.googleapis.com/auth/youtube.readonly']);
export const YT_ORIGIN='https://c-edi-palabras-que-despiertan.vercel.app';
export const YT_CALLBACK=YT_ORIGIN+'/api/impacto/youtube/callback';
const validChannel=s=>typeof s==='string'&&/^UC[A-Za-z0-9_-]{22}$/.test(s);
const safeString=s=>typeof s==='string'&&s.length>0&&s.length<=8192&&!/[\x00-\x20\x7f]/.test(s);
const validConfig=c=>c&&typeof c.clientId==='string'&&/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(c.clientId)&&safeString(c.clientSecret)&&validChannel(c.channelId);
const scopeList=s=>typeof s==='string'?[...new Set(s.split(/\s+/).filter(Boolean))].sort():[];
const exactScopes=s=>s.length===YT_SCOPES.length&&YT_SCOPES.every(x=>s.includes(x));
export function authorizationUrl(c,state,verifier){
 if(!validConfig(c)||!(/^[a-f0-9]{64}$/.test(state))||!(/^[A-Za-z0-9_-]{43,128}$/.test(verifier)))throw Error('OAUTH_CONFIG');
 const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 u.search=new URLSearchParams({client_id:c.clientId,redirect_uri:YT_CALLBACK,response_type:'code',scope:YT_SCOPES.join(' '),state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',access_type:'offline',prompt:'consent',include_granted_scopes:'false'}).toString();
 return u;
}
async function jsonRequest(url,init,fetcher){
 const r=await fetcher(url,{...init,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('PROVIDER_HTTP_'+r.status);
 return r.json();
}
async function tokenRequest(c,fields,fetcher){
 if(!validConfig(c))throw Error('OAUTH_CONFIG');
 return jsonRequest('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,...fields})},fetcher);
}
function grant(response,previous,now){
 const scopes=response.scope===undefined&&previous?previous.scopes:scopeList(response.scope);
 if(!exactScopes(scopes)||!safeString(response.access_token)||String(response.token_type).toLowerCase()!=='bearer'||!Number.isSafeInteger(response.expires_in)||response.expires_in<=0||response.expires_in>86400)throw Error('INVALID_GRANT');
 const refresh=response.refresh_token??previous?.refreshToken;
 if(!safeString(refresh))throw Error('REFRESH_UNAVAILABLE');
 // In external testing mode the refresh grant is bounded by seven days from consent.
 // Refreshing the access token never silently extends that deadline.
 const issuedAt=previous?.refreshIssuedAt??now;
 const reported=response.refresh_token_expires_in;
 if(reported!==undefined&&(!Number.isSafeInteger(reported)||reported<=0||reported>315360000))throw Error('INVALID_REFRESH_EXPIRY');
 const known=previous?.refreshExpiresAt??(now+7*86400000);
 const refreshExpiresAt=Math.min(known,reported===undefined?known:now+reported*1000);
 if(!Number.isSafeInteger(issuedAt)||issuedAt>now||!Number.isSafeInteger(refreshExpiresAt)||refreshExpiresAt<=now)throw Error('REFRESH_EXPIRED');
 return {scopes,accessToken:response.access_token,refreshToken:refresh,expiresAt:now+response.expires_in*1000,refreshIssuedAt:issuedAt,refreshExpiresAt};
}
export async function exchangeAuthorization(c,code,verifier,fetcher=fetch,now=Date.now()){
 if(!safeString(code)||!(/^[A-Za-z0-9_-]{43,128}$/.test(verifier)))throw Error('OAUTH_CODE');
 return grant(await tokenRequest(c,{grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:YT_CALLBACK},fetcher),null,now);
}
export async function refreshAuthorization(c,previous,fetcher=fetch,now=Date.now()){
 if(!previous||!exactScopes(previous.scopes??[])||!safeString(previous.refreshToken))throw Error('INVALID_PREVIOUS_GRANT');
 if(!Number.isSafeInteger(previous.refreshExpiresAt)||previous.refreshExpiresAt<=now)throw Error('REFRESH_EXPIRED_OR_UNVERIFIED');
 return grant(await tokenRequest(c,{grant_type:'refresh_token',refresh_token:previous.refreshToken},fetcher),previous,now);
}
export async function verifyChannel(c,accessToken,fetcher=fetch){
 if(!validConfig(c)||!safeString(accessToken))throw Error('CHANNEL_CONFIG');
 const url=new URL('https://youtube.googleapis.com/youtube/v3/channels');
 url.search=new URLSearchParams({part:'id',mine:'true',maxResults:'50'}).toString();
 const b=await jsonRequest(url.href,{method:'GET',headers:{Authorization:'Bearer '+accessToken}},fetcher);
 if(!Array.isArray(b.items)||b.items.length!==1||b.items[0]?.id!==c.channelId||b.nextPageToken)throw Error('CHANNEL_MISMATCH');
 return c.channelId;
}
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export async function queryChannel(c,accessToken,startDate,endDate,fetcher=fetch){
 if(!validConfig(c)||!safeString(accessToken)||!validDate(startDate)||!validDate(endDate)||startDate>endDate||(Date.parse(endDate)-Date.parse(startDate))>31*86400000)throw Error('REPORT_CONFIG');
 const u=new URL('https://youtubeanalytics.googleapis.com/v2/reports');
 u.search=new URLSearchParams({ids:'channel=='+c.channelId,startDate,endDate,metrics:'views,estimatedMinutesWatched',dimensions:'day'}).toString();
 const b=await jsonRequest(u.href,{method:'GET',headers:{Authorization:'Bearer '+accessToken}},fetcher);
 const names=b.columnHeaders?.map(h=>h.name);
 if(!Array.isArray(names)||names.join(',')!=='day,views,estimatedMinutesWatched'||!Array.isArray(b.rows??[]))throw Error('REPORT_SCHEMA');
 const seen=new Set(),rows=[];
 for(const row of b.rows??[]){
  if(!Array.isArray(row)||row.length!==3||!validDate(row[0])||row[0]<startDate||row[0]>endDate||seen.has(row[0])||!row.slice(1).every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('REPORT_ROW');
  seen.add(row[0]);rows.push({date:row[0],views:row[1],estimatedMinutesWatched:row[2]});
 }
 return {level:'channel',period:'calendar_day',traffic:'all',eligibleForVideoLearning:false,rows:rows.sort((a,b)=>a.date.localeCompare(b.date))};
}

// R004: read-only report for a video already linked by the editorial library.
// Keep calendar-day/all-traffic reports outside exact-hour organic learning.
const VIDEO_METRICS=Object.freeze([
 ['views','views','count'],['engagedViews','engagedViews','count'],
 ['averageWatchSeconds','averageViewDuration','number'],
 ['averageViewPercentage','averageViewPercentage','number'],['shares','shares','count']
]);
export function pacificDay(time){
 if(!Number.isFinite(time))throw Error('REPORT_DATE');
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(time));
 const field=k=>parts.find(p=>p.type===k)?.value;
 const day=field('year')+'-'+field('month')+'-'+field('day');
 if(!validDate(day))throw Error('REPORT_DATE');
 return day;
}
export async function queryEditorialVideo(c,accessToken,videoId,fetcher=fetch,now=Date.now()){
 if(!validConfig(c)||!safeString(accessToken)||typeof videoId!=='string'||!(/^[A-Za-z0-9_-]{11}$/.test(videoId))||!Number.isFinite(now))throw Error('VIDEO_CONFIG');
 const metadata=new URL('https://youtube.googleapis.com/youtube/v3/videos');
 metadata.search=new URLSearchParams({part:'snippet',id:videoId,fields:'items(id,snippet(channelId,publishedAt)),nextPageToken'}).toString();
 const headers={Authorization:'Bearer '+accessToken};
 const b=await jsonRequest(metadata.href,{method:'GET',headers},fetcher);
 if(!Array.isArray(b.items)||b.items.length!==1||b.nextPageToken||b.items[0]?.id!==videoId||b.items[0]?.snippet?.channelId!==c.channelId)throw Error('VIDEO_CHANNEL_MISMATCH');
 const publishedAt=b.items[0].snippet.publishedAt;
 if(typeof publishedAt!=='string'||!(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(publishedAt))||!validDate(publishedAt.slice(0,10)))throw Error('VIDEO_PUBLICATION_DATE');
 const instant=Date.parse(publishedAt);
 if(!Number.isFinite(instant)||instant>now)throw Error('VIDEO_PUBLICATION_DATE');
 const startDate=pacificDay(instant);
 const lastDate=new Date(Date.parse(startDate)+6*86400000).toISOString().slice(0,10);
 const endDate=[lastDate,pacificDay(now)].sort()[0];
 const u=new URL('https://youtubeanalytics.googleapis.com/v2/reports');
 u.search=new URLSearchParams({ids:'channel=='+c.channelId,filters:'video=='+videoId,startDate,endDate,dimensions:'day',metrics:VIDEO_METRICS.map(x=>x[1]).join(',')}).toString();
 const report=await jsonRequest(u.href,{method:'GET',headers},fetcher);
 const names=report.columnHeaders?.map(h=>h?.name);
 const expected=['day',...VIDEO_METRICS.map(x=>x[1])];
 if(!Array.isArray(names)||names.length!==expected.length||new Set(names).size!==names.length||!expected.every(k=>names.includes(k))||!Array.isArray(report.rows??[]))throw Error('VIDEO_REPORT_SCHEMA');
 const seen=new Set(),rows=[];
 for(const row of report.rows??[]){
  if(!Array.isArray(row)||row.length!==names.length)throw Error('VIDEO_REPORT_ROW');
  const date=row[names.indexOf('day')];
  if(!validDate(date)||date<startDate||date>endDate||seen.has(date))throw Error('VIDEO_REPORT_ROW');
  seen.add(date);
  const metrics={};
  for(const [key,name,unit] of VIDEO_METRICS){
   const v=row[names.indexOf(name)];
   metrics[key]=typeof v==='number'&&Number.isFinite(v)&&v>=0&&(unit!=='count'||Number.isSafeInteger(v))?v:null;
  }
  rows.push({date,...metrics});
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date));
 return {level:'video',videoId,publishedAt,startDate,endDate,period:'calendar_day',timeZone:'America/Los_Angeles',traffic:'all',eligibleForVideoLearning:false,status:rows.some(r=>VIDEO_METRICS.some(([key])=>r[key]!==null))?'reported_days_only':'unavailable',rows};
}
