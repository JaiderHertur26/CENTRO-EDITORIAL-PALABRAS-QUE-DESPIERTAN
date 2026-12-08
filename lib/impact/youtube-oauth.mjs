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
