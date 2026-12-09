import test from 'node:test';
import assert from 'node:assert/strict';
import {createMetaReadClient} from '../lib/impact/meta-read.mjs';
const config={pageId:'111111',instagramId:'222222',username:'test_editorial'};
const user='synthetic-user-authorization-123',page='synthetic-page-authorization-123';
const scopes=['instagram_basic','instagram_manage_insights','pages_show_list','pages_read_engagement','read_insights'];
const metric=(name,value)=>({data:[{name,period:'lifetime',values:[{value}]}]});
function fixture({granted=scopes,linked=config.instagramId,pageIdentity=config.pageId,mediaType='REELS',fbVideo='444444',empty=false,failMetric=false,failPageMetric=false}={}){
 const calls=[];
 const fetcher=async(url,init)=>{
  const u=new URL(url),path=u.pathname.slice('/v26.0/'.length),m=u.searchParams.get('metric');calls.push(path);
  assert.equal(u.origin,'https://graph.facebook.com');assert.equal(init.method,'GET');assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');assert.equal(u.searchParams.has('access_token'),false);
  assert.equal(init.headers.Authorization,'Bearer '+(['me',config.pageId+'/videos',config.pageId+'/insights','444444/video_insights'].includes(path)?page:user));
  let body;
  if(path==='me/permissions')body={data:granted.map(permission=>({permission,status:'granted'}))};
  else if(path===config.pageId)body={id:config.pageId,instagram_business_account:{id:linked,username:config.username},access_token:page};
  else if(path==='me')body={id:pageIdentity};
  else if(path===config.instagramId+'/media')body={data:[{id:'333333',media_product_type:mediaType,timestamp:'2026-12-07T18:00:00+0000'}]};
  else if(path===config.pageId+'/videos')body={data:[{id:fbVideo}]};
  else if(path===config.pageId+'/insights')body={data:[{name:m,period:'day',values:[{end_time:'2026-12-07T08:00:00+0000',value:10}]}]};
  else if(path==='333333/insights')body=empty?{data:[]}:metric(m,m==='shares'?0:21);
  else if(path==='444444/video_insights')body=empty?{data:[]}:metric(m,12345);
  else throw Error('UNEXPECTED_PATH');
  if(failPageMetric&&path===config.pageId+'/insights'&&m==='page_total_media_view_unique')return {ok:false,status:400};
  if(failMetric&&path==='333333/insights')return {ok:false,status:failMetric===true?429:failMetric};
  return {ok:true,json:async()=>body};
 };
 return {calls,client:createMetaReadClient(config,user,fetcher)};
}
test('reject missing and publishing scopes before account requests',async()=>{
 for(const granted of [scopes.slice(1),[...scopes,'pages_manage_posts']]){
  const f=fixture({granted});await assert.rejects(f.client.instagramReel('333333'),/META_SCOPE_MISMATCH/);assert.deepEqual(f.calls,['me/permissions']);
 }
});
test('reject wrong linked Instagram account or page-token identity',async()=>{
 for(const patch of [{linked:'999999'},{pageIdentity:'999999'}]){
  const f=fixture(patch);await assert.rejects(f.client.facebookPage('2026-12-01','2026-12-07'),/META_(ASSET|PAGE_TOKEN)_MISMATCH/);assert.ok(!f.calls.includes(config.pageId+'/insights'));
 }
});
test('Instagram owned reel, explicit zero, unavailable value and rate limit',async()=>{
 const r=await fixture().client.instagramReel('333333');assert.equal(r.metrics.views.value,21);assert.equal(r.metrics.shares.value,0);assert.equal(r.eligibleForVideoLearning,false);
 const e=await fixture({empty:true}).client.instagramReel('333333');assert.equal(e.metrics.views.value,null);
 const f=fixture({mediaType:'FEED'});await assert.rejects(f.client.instagramReel('333333'),/META_REEL_UNVERIFIED/);assert.ok(!f.calls.includes('333333/insights'));
 await assert.rejects(fixture({failMetric:true}).client.instagramReel('333333'),/META_HTTP_429/);
 for(const status of [400,401,403,500])await assert.rejects(fixture({failMetric:status}).client.instagramReel('333333'),new RegExp('META_HTTP_'+status));
});
test('Facebook page aggregates and individual video metrics stay distinct',async()=>{
 const f=fixture();const p=await f.client.facebookPage('2026-12-01','2026-12-07');assert.equal(p.level,'page');assert.equal(p.reports.length,2);assert.equal(p.eligibleForVideoLearning,false);
 const v=await f.client.facebookVideo('444444');assert.equal(v.level,'video');assert.equal(v.metrics.averageWatchSeconds.value,12.345);
 const missing=await fixture({empty:true}).client.facebookVideo('444444');assert.equal(missing.metrics.averageWatchSeconds.value,null);
 await assert.rejects(fixture({fbVideo:'999999'}).client.facebookVideo('444444'),/META_VIDEO_UNVERIFIED/);
});

test('one failed Facebook metric preserves other confirmed observations without fabricating zeros',async()=>{
 const p=await fixture({failPageMetric:true}).client.facebookPage('2026-12-01','2026-12-07');
 assert.equal(p.reports[0].observations[0].value,10);
 assert.equal(p.reports[1].status,'query_failed');assert.equal(p.reports[1].reason,'META_HTTP_400');assert.deepEqual(p.reports[1].observations,[]);
});
test('latest Instagram reel is verified, returns cumulative metrics and never joins organic learning',async()=>{
 const r=await fixture().client.latestInstagramReel();
 assert.equal(r.status,'reported');assert.equal(r.mediaId,'333333');assert.equal(r.metrics.views.value,21);assert.equal(r.metrics.shares.value,0);assert.equal(r.eligibleForVideoLearning,false);
 const f=await fixture({mediaType:'FEED'}).client.latestInstagramReel();assert.equal(f.status,'no_reel');assert.deepEqual(f.metrics,{});
 const e=await fixture({failMetric:true}).client.latestInstagramReel();assert.equal(e.status,'unavailable');assert.equal(e.metrics.views.value,null);
 await assert.rejects(fixture({linked:'999999'}).client.latestInstagramReel(),/META_ASSET_MISMATCH/);
});
