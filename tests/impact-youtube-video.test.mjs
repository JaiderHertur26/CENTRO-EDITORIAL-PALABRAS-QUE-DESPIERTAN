import test from 'node:test';
import assert from 'node:assert/strict';
import {queryEditorialVideo,pacificDay} from '../lib/impact/youtube-oauth.mjs';
const c={clientId:'synthetic.apps.googleusercontent.com',clientSecret:'synthetic',channelId:'UC'+'a'.repeat(22)};
const vid='abcdefghijk',now=Date.parse('2026-12-07T20:00:00Z');
const video={items:[{id:vid,snippet:{channelId:c.channelId,publishedAt:'2026-12-07T02:00:00Z'}}]};
const columns=['day','views','engagedViews','averageViewDuration','averageViewPercentage','shares'];
const report={columnHeaders:columns.map(name=>({name})),rows:[['2026-12-06',5,3,12.5,20.1,0],['2026-12-07',0,0,null,null,0]]};
function fixture(v=video,r=report){
 const calls=[];
 return {calls,fetcher:async(url,init)=>{
  const u=new URL(url);calls.push(u);assert.equal(init.method,'GET');assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');assert.equal(u.searchParams.has('access_token'),false);
  return {ok:true,json:async()=>u.hostname==='youtube.googleapis.com'?v:r};
 }};
}
test('video report is bound to the verified channel, video and actual publication day',async()=>{
 const f=fixture();const r=await queryEditorialVideo(c,'synthetic-access',vid,f.fetcher,now);
 assert.equal(f.calls.length,2);assert.equal(f.calls[1].searchParams.get('ids'),'channel=='+c.channelId);assert.equal(f.calls[1].searchParams.get('filters'),'video=='+vid);
 assert.equal(r.startDate,'2026-12-06');assert.equal(r.endDate,'2026-12-07');assert.equal(r.eligibleForVideoLearning,false);
 assert.equal(r.rows[0].shares,0);assert.equal(r.rows[1].averageWatchSeconds,null);assert.equal(r.rows[0].averageViewPercentage,20.1);
});
test('wrong channel, missing video, or mismatched id stop before analytics',async()=>{
 for(const v of [{items:[]},{items:[{id:vid,snippet:{channelId:'UC'+'b'.repeat(22)}}]},{items:[{id:'xxxxxxxxxxx',snippet:video.items[0].snippet}]}]){
  const f=fixture(v);await assert.rejects(queryEditorialVideo(c,'synthetic-access',vid,f.fetcher,now),/VIDEO_CHANNEL_MISMATCH/);assert.equal(f.calls.length,1);
 }
});
test('empty observations are unavailable, invalid or duplicate days are rejected',async()=>{
 const f=fixture(video,{columnHeaders:report.columnHeaders});const r=await queryEditorialVideo(c,'synthetic-access',vid,f.fetcher,now);assert.equal(r.status,'unavailable');assert.deepEqual(r.rows,[]);
 for(const rows of [[report.rows[0],report.rows[0]],[['2026-12-05',1,1,1,1,1]]])await assert.rejects(queryEditorialVideo(c,'synthetic-access',vid,fixture(video,{...report,rows}).fetcher,now),/VIDEO_REPORT_ROW/);
});
test('first seven Pacific calendar days, not exact 168-hour observation',async()=>{
 const f=fixture(video,{...report,rows:[]});const r=await queryEditorialVideo(c,'synthetic-access',vid,f.fetcher,Date.parse('2026-12-20T20:00:00Z'));assert.equal(r.endDate,'2026-12-12');assert.equal(r.traffic,'all');assert.equal(r.period,'calendar_day');
 assert.equal(pacificDay(Date.parse('2026-07-01T06:59:00Z')),'2026-06-30');
});
