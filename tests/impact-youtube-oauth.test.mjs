import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizationUrl,exchangeAuthorization,refreshAuthorization,verifyChannel,queryChannel,YT_SCOPES,YT_CALLBACK} from '../lib/impact/youtube-oauth.mjs';
import {sealGrant,openGrant} from '../lib/impact/credential-envelope.mjs';
const conf={clientId:'test.apps.googleusercontent.com',clientSecret:'synthetic-test-only',channelId:'UC'+'a'.repeat(22)};
const verifier='v'.repeat(64),now=Date.parse('2026-12-07T20:00:00Z'),state='a'.repeat(64);
const response={access_token:'synthetic-access',refresh_token:'synthetic-refresh',scope:YT_SCOPES.join(' '),token_type:'Bearer',expires_in:3600};
const mock=(payload,status=200)=>async(url,init)=>{
 assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');
 assert.ok(['oauth2.googleapis.com','youtube.googleapis.com','youtubeanalytics.googleapis.com'].includes(new URL(url).hostname));
 assert.equal(new URL(url).searchParams.has('access_token'),false);
 return {ok:status===200,status,json:async()=>payload};
};
test('OAuth starts only with fixed callback, exact read scopes and PKCE',()=>{
 const u=authorizationUrl(conf,state,verifier);
 assert.equal(u.origin,'https://accounts.google.com');assert.equal(u.searchParams.get('redirect_uri'),YT_CALLBACK);
 assert.equal(u.searchParams.get('scope'),YT_SCOPES.join(' '));assert.equal(u.searchParams.get('code_challenge_method'),'S256');
 assert.equal(u.searchParams.get('access_type'),'offline');assert.notEqual(u.searchParams.get('code_challenge'),verifier);
 assert.throws(()=>authorizationUrl(conf,'bad',verifier));assert.throws(()=>authorizationUrl({...conf,channelId:'bad'},state,verifier));
});
test('exchange and refresh validate exact scopes, preserve an omitted refresh token, and reject provider errors',async()=>{
 const g=await exchangeAuthorization(conf,'synthetic-code',verifier,mock(response),now);
 assert.equal(g.expiresAt,now+3600000);
 const renewed=await refreshAuthorization(conf,g,mock({...response,scope:undefined,refresh_token:undefined}),now+5000);
 assert.equal(renewed.refreshToken,g.refreshToken);assert.equal(renewed.expiresAt,now+3605000);
 await assert.rejects(exchangeAuthorization(conf,'synthetic-code',verifier,mock({...response,scope:YT_SCOPES[0]}),now),/INVALID_GRANT/);
 await assert.rejects(exchangeAuthorization(conf,'synthetic-code',verifier,mock({...response,scope:YT_SCOPES.join(' ')+' extra'}),now),/INVALID_GRANT/);
 await assert.rejects(refreshAuthorization(conf,g,mock({},403),now),/PROVIDER_HTTP_403/);
});
test('channel identity must be exactly the configured channel',async()=>{
 assert.equal(await verifyChannel(conf,'synthetic-access',mock({items:[{id:conf.channelId}]})),conf.channelId);
 await assert.rejects(verifyChannel(conf,'synthetic-access',mock({items:[{id:'UC'+'b'.repeat(22)}]})),/CHANNEL_MISMATCH/);
 await assert.rejects(verifyChannel(conf,'synthetic-access',mock({items:[{id:conf.channelId}],nextPageToken:'next'})),/CHANNEL_MISMATCH/);
});
test('official report is bound to channel, preserves zero and missing days, rejects duplicates',async()=>{
 const data={columnHeaders:['day','views','estimatedMinutesWatched'].map(name=>({name})),rows:[['2026-12-05',0,0],['2026-12-03',10,3]]};
 const r=await queryChannel(conf,'synthetic-access','2026-12-01','2026-12-07',mock(data));
 assert.equal(r.level,'channel');assert.equal(r.eligibleForVideoLearning,false);assert.deepEqual(r.rows.map(x=>x.views),[10,0]);
 await assert.rejects(queryChannel(conf,'synthetic-access','2026-12-01','2026-12-07',mock({...data,rows:[data.rows[0],data.rows[0]]})),/REPORT_ROW/);
 await assert.rejects(queryChannel(conf,'synthetic-access','2026-02-30','2026-12-07',mock(data)),/REPORT_CONFIG/);
});
test('authenticated encryption binds ciphertext to account and revision',()=>{
 const key='a'.repeat(64),rev='00000000-0000-4000-8000-000000000001',g={example:'synthetic-credential'};
 const envelope=sealGrant(g,key,conf.channelId,rev);
 assert.ok(!envelope.includes(g.example));assert.deepEqual(openGrant(envelope,key,conf.channelId,rev),g);
 assert.notEqual(envelope,sealGrant(g,key,conf.channelId,rev));
 assert.throws(()=>openGrant(envelope,'b'.repeat(64),conf.channelId,rev));
 assert.throws(()=>openGrant(envelope,key,'UC'+'b'.repeat(22),rev));
 assert.throws(()=>openGrant(envelope,key,conf.channelId,'00000000-0000-4000-8000-000000000002'));
 const pieces=envelope.split('.');pieces[3]=(pieces[3][0]==='A'?'B':'A')+pieces[3].slice(1);
 assert.throws(()=>openGrant(pieces.join('.'),key,conf.channelId,rev));
});

test('testing refresh deadline is fixed at consent and cannot be extended by token renewal',async()=>{
 const g=await exchangeAuthorization(conf,'synthetic-code',verifier,mock(response),now);
 assert.equal(g.refreshExpiresAt,now+7*86400000);
 assert.equal(g.refreshIssuedAt,now);
 const r=await refreshAuthorization(conf,g,mock({...response,scope:undefined,refresh_token:undefined}),now+86400000);
 assert.equal(r.refreshExpiresAt,g.refreshExpiresAt);
 await assert.rejects(refreshAuthorization(conf,g,mock(response),g.refreshExpiresAt),/REFRESH_EXPIRED_OR_UNVERIFIED/);
 const limited=await exchangeAuthorization(conf,'synthetic-code',verifier,mock({...response,refresh_token_expires_in:7200}),now);
 assert.equal(limited.refreshExpiresAt,now+7200000);
 await assert.rejects(refreshAuthorization(conf,{...g,refreshExpiresAt:undefined},mock(response),now),/REFRESH_EXPIRED_OR_UNVERIFIED/);
});
