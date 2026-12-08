// R004: official OAuth preparation, never import into a client component.
import {OFFICIAL_ORIGIN} from './deployment-boundary.mjs';
import {createMetaReadClient} from './meta-read.mjs';
export const META_CALLBACK=OFFICIAL_ORIGIN+'/api/impacto/meta/callback';
export const META_READ_SCOPES=Object.freeze(['instagram_basic','instagram_manage_insights','pages_show_list','pages_read_engagement','read_insights']);
const id=v=>typeof v==='string'&&/^\d{5,30}$/.test(v);
const safe=v=>typeof v==='string'&&v.length>=16&&v.length<=8192&&!/[\x00-\x20\x7f]/.test(v);
const configValid=c=>c&&id(c.appId)&&id(c.configId)&&id(c.pageId)&&id(c.instagramId)&&typeof c.username==='string'&&/^[A-Za-z0-9_.]{1,30}$/.test(c.username);
const serverValid=c=>configValid(c)&&safe(c.appSecret);
export function metaImpactAuthorizationUrl(c,state){
 if(!configValid(c)||typeof state!=='string'||!(/^[a-f0-9]{64}$/.test(state)))throw Error('META_OAUTH_CONFIG');
 const u=new URL('https://www.facebook.com/v26.0/dialog/oauth');
 u.search=new URLSearchParams({client_id:c.appId,config_id:c.configId,redirect_uri:META_CALLBACK,response_type:'code',override_default_response_type:'true',state}).toString();
 return u;
}
export function validateMetaGrant(c,body,now=Date.now(),previousExpiry=undefined){
 if(!configValid(c)||!Number.isSafeInteger(now)||now<=0)throw Error('META_GRANT_CONFIG');
 const d=body?.data;
 if(!d||d.is_valid!==true||d.type!=='USER'||d.app_id!==c.appId||!id(d.user_id))throw Error('META_GRANT_IDENTITY');
 if(!Array.isArray(d.scopes)||META_READ_SCOPES.some(s=>!d.scopes.includes(s))||d.scopes.some(s=>!META_READ_SCOPES.includes(s)&&s!=='public_profile'))throw Error('META_GRANT_SCOPE');
 const expiries=[d.expires_at,d.data_access_expires_at];
 const valid=x=>Number.isSafeInteger(x)&&x>0&&x<=Math.floor(Number.MAX_SAFE_INTEGER/1000);
 // Only an existing authenticated encrypted grant may supply a finite cap.
 // A missing/zero provider timestamp cannot extend that cap, nor override an expired timestamp.
 const prior=previousExpiry!==undefined;
 if(prior&&(!Number.isSafeInteger(previousExpiry)||previousExpiry<=now))throw Error('META_GRANT_EXPIRED');
 if(!expiries.every(x=>valid(x)||(prior&&(x===0||x===undefined||x===null))))throw Error('META_GRANT_EXPIRY_UNVERIFIED');
 const bounds=expiries.filter(valid).map(x=>x*1000);
 if(prior)bounds.push(previousExpiry);
 const expiresAt=Math.min(...bounds);
 if(!Number.isSafeInteger(expiresAt)||expiresAt<=now)throw Error('META_GRANT_EXPIRED');
// Meta debug_token omits target_ids for permissions applicable to all assets.
// Absence of a per-scope target list is not evidence of ownership: verifyAssets
// independently checks the exact configured page, linked Instagram and page token.
// Explicit restrictions must still include the expected asset and no foreign asset.
 const granular=d.granular_scopes;
 if(!Array.isArray(granular))throw Error('META_GRANT_ASSETS_UNVERIFIED');
 for(const s of META_READ_SCOPES){
  const matches=granular.filter(g=>g?.scope===s);
  if(matches.length>1)throw Error('META_GRANT_ASSETS_UNVERIFIED');
  if(matches.length===0)continue;
  const targets=matches[0].target_ids;
  if(targets===undefined||targets===null)continue;
  if(!Array.isArray(targets)||targets.length===0)throw Error('META_GRANT_ASSETS_UNVERIFIED');
  const expected=s.startsWith('instagram_')?c.instagramId:c.pageId;
  if(!targets.includes(expected)||targets.some(t=>t!==c.pageId&&t!==c.instagramId))throw Error('META_GRANT_ASSET_MISMATCH');
 }
 return {expiresAt,scopes:[...META_READ_SCOPES],checkedAt:now};
}
async function graph(path,params,fetcher,authorization){
 const url=new URL('https://graph.facebook.com/v26.0/'+path);
 url.search=new URLSearchParams(params).toString();
 let r;
 try{r=await fetcher(url.href,{method:'GET',headers:authorization?{Authorization:'Bearer '+authorization}:{},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});}
 catch{throw Error('META_OAUTH_NETWORK');}
 if(!r.ok)throw Error('META_OAUTH_HTTP_'+r.status);
 let b;try{b=await r.json();}catch{throw Error('META_OAUTH_SCHEMA');}
 if(!b||b.error)throw Error('META_OAUTH_RESPONSE');
 return b;
}
export async function inspectMetaAuthorization(c,accessToken,fetcher=fetch,now=Date.now(),previousExpiry=undefined){
 if(!serverValid(c)||!safe(accessToken))throw Error('META_OAUTH_CONFIG');
 const b=await graph('debug_token',{input_token:accessToken},fetcher,c.appId+'|'+c.appSecret);
 return validateMetaGrant(c,b,now,previousExpiry);
}
export async function exchangeMetaAuthorization(c,code,fetcher=fetch,now=Date.now()){
 if(!serverValid(c)||!safe(code))throw Error('META_OAUTH_CONFIG');
 const short=await graph('oauth/access_token',{client_id:c.appId,client_secret:c.appSecret,redirect_uri:META_CALLBACK,code},fetcher);
 if(!safe(short.access_token)||String(short.token_type).toLowerCase()!=='bearer')throw Error('META_OAUTH_TOKEN');
 await inspectMetaAuthorization(c,short.access_token,fetcher,now);
 const long=await graph('oauth/access_token',{grant_type:'fb_exchange_token',client_id:c.appId,client_secret:c.appSecret,fb_exchange_token:short.access_token},fetcher);
 if(!safe(long.access_token)||String(long.token_type).toLowerCase()!=='bearer')throw Error('META_OAUTH_TOKEN');
 const evidence=await inspectMetaAuthorization(c,long.access_token,fetcher,now);
 const client=createMetaReadClient(c,long.access_token,fetcher);
 // Only return the new grant after asset verification. No credential persistence here.
 await client.verifyAssets();
 return {...evidence,accessToken:long.access_token};
}
