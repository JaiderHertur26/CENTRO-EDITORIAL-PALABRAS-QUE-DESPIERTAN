import test from 'node:test';
import assert from 'node:assert/strict';
import {connectionHealth,parseFacebookPageDaily} from '../lib/impact/connection-health.mjs';
const now=Date.parse('2026-12-07T20:00:00Z');
const scopes=['https://www.googleapis.com/auth/yt-analytics.readonly','https://www.googleapis.com/auth/youtube.readonly'];
const id='UC'+ 'a'.repeat(22);
const base={platform:'youtube',expectedAccountId:id,verifiedAccountId:id,scopes,expiresAt:now+3600000,refreshExpiresAt:now+6*86400000,checkedAt:now,credentialAvailable:true,refreshVerifiedAt:now,liveReadAt:now,liveReadStatus:'numeric_data',source:'official-api'};
test('health requires identity, current permission, available credential and non-expired authorization',()=>{
 assert.equal(connectionHealth({...base,verifiedAccountId:'UC'+'b'.repeat(22)},now).state,'account_unverified');
 assert.equal(connectionHealth({...base,scopes:[scopes[0]]},now).state,'permission_missing');
 assert.equal(connectionHealth({...base,expiresAt:undefined},now).state,'expiry_unverified');
 assert.equal(connectionHealth({...base,expiresAt:now},now).state,'expired');
 assert.equal(connectionHealth({...base,credentialAvailable:false},now).state,'credential_unavailable');
});
test('HTTP success alone is not sufficient and stale evidence cannot unlock automatic reading',()=>{
 for(const patch of [{liveReadStatus:'empty_data'},{liveReadAt:now-25*3600000},{liveReadAt:now+1},{source:'native-export'},{checkedAt:undefined}]){
  const r=connectionHealth({...base,...patch},now);assert.equal(r.state,'live_read_unverified');assert.equal(r.automaticReadAllowed,false);
 }
});
test('renewal requires fresh evidence and controlled read never approves publication, spending or learning',()=>{
 assert.equal(connectionHealth({...base,expiresAt:now+120000},now).state,'renewal_due');
 assert.equal(connectionHealth({...base,refreshVerifiedAt:undefined},now).state,'renewal_unverified');
 const r=connectionHealth(base,now);
 assert.equal(r.state,'ready_for_controlled_read');assert.equal(r.automaticReadAllowed,true);
 assert.equal(r.learningAllowed,false);assert.equal(r.automaticPublication,false);assert.equal(r.automaticSpend,false);
 assert.throws(()=>connectionHealth({...base,access_token:'synthetic'},now),/HEALTH_METADATA/);
});
const metric='page_media_view';
const payload=values=>({data:[{name:metric,period:'day',values}]});
test('Facebook page aggregates retain source boundaries and are never video learning observations',()=>{
 const r=parseFacebookPageDaily(metric,payload([{end_time:'2026-12-07T08:00:00+0000',value:1234},{end_time:'2026-12-06T08:00:00+0000',value:0},{end_time:'2026-12-05T08:00:00+0000',value:null}]));
 assert.equal(r.level,'page');assert.equal(r.eligibleForVideoLearning,false);
 assert.equal(r.status,'reported_periods_only');assert.deepEqual(r.observations.map(x=>x.value),[null,0,1234]);
 assert.equal(r.observations[2].sourceEndTime,'2026-12-07T08:00:00+0000');
 assert.equal(r.observations[2].endTime,'2026-12-07T08:00:00.000Z');
});
test('Facebook daily reports reject duplicate instants and invalid or unavailable data',()=>{
 assert.equal(parseFacebookPageDaily(metric,payload([{end_time:'2026-12-07T08:00:00+0000',value:2},{end_time:'2026-12-07T03:00:00-05:00',value:3}])).status,'invalid');
 assert.equal(parseFacebookPageDaily(metric,payload([{end_time:'invalid',value:2}])).status,'invalid');
 assert.equal(parseFacebookPageDaily(metric,{data:[]}).status,'unavailable');
 assert.equal(parseFacebookPageDaily(metric,payload([{end_time:'2026-12-07T08:00:00Z',value:-1}])).observations[0].value,null);
 assert.throws(()=>parseFacebookPageDaily('total_video_views',payload([])),/PAGE_METRIC/);
});

test('short-lived YouTube access does not imply imminent loss of authorization',()=>{
 assert.equal(connectionHealth(base,now).state,'ready_for_controlled_read');
 assert.equal(connectionHealth({...base,refreshExpiresAt:undefined},now).state,'refresh_expiry_unverified');
 assert.equal(connectionHealth({...base,refreshExpiresAt:now},now).state,'reconnect_required');
 assert.equal(connectionHealth({...base,refreshExpiresAt:now+24*3600000},now).state,'reconnect_due');
 assert.equal(connectionHealth({...base,expiresAt:now+60000},now).state,'renewal_due');
});
