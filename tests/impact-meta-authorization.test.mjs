import test from 'node:test';
import assert from 'node:assert/strict';
import {META_CALLBACK,META_READ_SCOPES,metaImpactAuthorizationUrl,validateMetaGrant,exchangeMetaAuthorization} from '../lib/impact/meta-authorization.mjs';
const c={appId:'111111',configId:'222222',pageId:'333333',instagramId:'444444',username:'synthetic_editorial',appSecret:'synthetic-secret-123456'};
const now=Date.parse('2026-12-07T20:00:00Z'),seconds=now/1000;
const d={app_id:c.appId,type:'USER',user_id:'555555',is_valid:true,scopes:[...META_READ_SCOPES,'public_profile'],expires_at:seconds+3600,data_access_expires_at:seconds+7200,granular_scopes:META_READ_SCOPES.map(scope=>({scope,target_ids:[scope.startsWith('instagram_')?c.instagramId:c.pageId]}))};
test('dedicated Meta consent has fixed callback, business configuration and no secret',()=>{
 const u=metaImpactAuthorizationUrl(c,'a'.repeat(64));assert.equal(u.origin,'https://www.facebook.com');assert.equal(u.searchParams.get('config_id'),c.configId);assert.equal(u.searchParams.get('redirect_uri'),META_CALLBACK);assert.equal(u.searchParams.get('response_type'),'code');assert.equal(u.searchParams.has('scope'),false);assert.equal(u.href.includes(c.appSecret),false);
 assert.throws(()=>metaImpactAuthorizationUrl(c,'wrong'),/META_OAUTH_CONFIG/);
});
test('grant checks app, type, scopes, expiry and exact permitted assets',()=>{
 assert.equal(validateMetaGrant(c,{data:d},now).expiresAt,now+3600000);
 for(const patch of [{app_id:'999999'},{is_valid:false},{type:'PAGE'},{scopes:[...d.scopes,'pages_manage_posts']},{scopes:d.scopes.slice(1)},{expires_at:0},{expires_at:seconds},{data_access_expires_at:undefined},{granular_scopes:null},{granular_scopes:[{scope:"pages_show_list",target_ids:[]}]},{granular_scopes:[{scope:"pages_show_list",target_ids:["999999"]}]},{granular_scopes:d.granular_scopes.map(g=>({...g,target_ids:[...g.target_ids,'999999']}))}]){
  assert.throws(()=>validateMetaGrant(c,{data:{...d,...patch}},now),/META_GRANT_/);
 }
});
test('exchange verifies short and long grants, permissions and assets before returning',async()=>{
 const calls=[],short='synthetic-short-authorization',long='synthetic-long-authorization',page='synthetic-page-authorization';
 const fetcher=async(url,init)=>{
  const u=new URL(url),path=u.pathname.slice('/v26.0/'.length);calls.push(path);
  assert.equal(u.origin,'https://graph.facebook.com');assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');
  let b;
  if(path==='oauth/access_token')b={access_token:u.searchParams.has('fb_exchange_token')?long:short,token_type:'bearer'};
  else if(path==='debug_token'){assert.equal(init.headers.Authorization,'Bearer '+c.appId+'|'+c.appSecret);b={data:d};}
  else if(path==='me/permissions')b={data:META_READ_SCOPES.map(permission=>({permission,status:'granted'}))};
  else if(path===c.pageId)b={id:c.pageId,instagram_business_account:{id:c.instagramId,username:c.username},access_token:page};
  else if(path==='me')b={id:c.pageId};else throw Error('UNEXPECTED');
  return {ok:true,json:async()=>b};
 };
 const g=await exchangeMetaAuthorization(c,'synthetic-code-123456',fetcher,now);
 assert.equal(g.accessToken,long);assert.deepEqual(calls,['oauth/access_token','debug_token','oauth/access_token','debug_token','me/permissions',c.pageId,'me']);
});
test('network or invalid grant never completes exchange',async()=>{
 await assert.rejects(exchangeMetaAuthorization(c,'synthetic-code-123456',async()=>{throw Error('private URL should not escape');},now),/^Error: META_OAUTH_NETWORK$/);
 const calls=[];await assert.rejects(exchangeMetaAuthorization(c,'synthetic-code-123456',async url=>{const u=new URL(url);calls.push(u.pathname);return {ok:true,json:async()=>u.pathname.endsWith('debug_token')?{data:{...d,is_valid:false}}:{access_token:'synthetic-short-authorization',token_type:'bearer'}}},now),/META_GRANT_IDENTITY/);
 assert.equal(calls.length,2);
});

test('documented unscoped user permissions still require live asset verification',async()=>{
 const all={...d,granular_scopes:[{scope:'pages_show_list'}]};
 assert.equal(validateMetaGrant(c,{data:all},now).expiresAt,now+3600000);
 const calls=[];
 const fetcher=async(url)=>{const p=new URL(url).pathname.split('/').pop();calls.push(p);let b;
 if(p==='access_token')b={access_token:'synthetic-token-at-least-20',token_type:'bearer'};
 else if(p==='debug_token')b={data:all};
 else if(p==='permissions')b={data:META_READ_SCOPES.map(permission=>({permission,status:'granted'}))};
 else if(p===c.pageId)b={id:'999999',instagram_business_account:{id:c.instagramId,username:c.username},access_token:'synthetic-page-at-least-20'};
 else throw Error('unexpected');
 return {ok:true,json:async()=>b};};
 await assert.rejects(exchangeMetaAuthorization(c,'synthetic-code-123456',fetcher,now),/META_ASSET_MISMATCH/);
 assert.ok(calls.includes(c.pageId));
});
test('existing encrypted grant supplies finite expiry cap only; no new or expired grant accepted',()=>{
 const cap=now+1800000;
 for(const patch of [{expires_at:0},{data_access_expires_at:undefined},{expires_at:0,data_access_expires_at:null}]){
  assert.equal(validateMetaGrant(c,{data:{...d,...patch}},now,cap).expiresAt,cap);
  assert.throws(()=>validateMetaGrant(c,{data:{...d,...patch}},now),/META_GRANT_EXPIRY_UNVERIFIED/);
 }
 assert.equal(validateMetaGrant(c,{data:{...d,expires_at:seconds+60}},now,cap).expiresAt,now+60000);
 for(const patch of [{expires_at:seconds},{expires_at:-1},{expires_at:'0'},{is_valid:false},{app_id:'999999'},{scopes:[...d.scopes,'pages_manage_posts']}])assert.throws(()=>validateMetaGrant(c,{data:{...d,...patch}},now,cap),/META_GRANT_/);
 assert.throws(()=>validateMetaGrant(c,{data:d},now,now),/META_GRANT_EXPIRED/);
});