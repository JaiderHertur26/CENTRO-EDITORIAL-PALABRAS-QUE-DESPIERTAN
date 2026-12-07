import test from 'node:test';
import assert from 'node:assert/strict';
import {readiness,requestPlan,parseMetaMetric,parseYouTubeReport} from '../lib/impact/measurement.mjs';
const range={startDate:'2026-12-01',endDate:'2026-12-07'},now=Date.parse('2026-12-07T12:00:00Z');
test('permission checks never equate publishing with insights or readiness with live verification',()=>{
 assert.equal(readiness('instagram',true,['instagram_basic','instagram_content_publish'],now+1000,now).state,'permission_missing');
 assert.equal(readiness('facebook',true,['read_insights','pages_read_engagement'],now-1,now).state,'expired');
 assert.equal(readiness('youtube',true,['https://www.googleapis.com/auth/yt-analytics.readonly'],now+1000,now).state,'permission_missing');
 const r=readiness('youtube',true,['https://www.googleapis.com/auth/yt-analytics.readonly','https://www.googleapis.com/auth/youtube.readonly'],now+1000,now);assert.equal(r.state,'eligible_for_read_test');assert.equal(r.liveVerified,false);
 assert.equal(readiness('facebook',false,[],now+1000,now).state,'account_unverified');
});
test('request plans allow only validated IDs, official fixed hosts and GET without credentials',()=>{
 const plans=[...requestPlan('instagram','123456'),...requestPlan('facebook','123456'),...requestPlan('youtube','abcdefghijk',range)];
 for(const p of plans){assert.equal(p.method,'GET');assert.ok(['graph.facebook.com','youtubeanalytics.googleapis.com'].includes(new URL(p.url).hostname));assert.equal(new URL(p.url).searchParams.has('access_token'),false);assert.equal(p.traffic,'all')}
 assert.throws(()=>requestPlan('facebook','1/../../me'));assert.throws(()=>requestPlan('youtube','abcdefghijk',{startDate:'2026-02-30',endDate:range.endDate}));
});
test('Meta converts milliseconds correctly and preserves explicit zeros without inventing absent data',()=>{
 const body={data:[{name:'total_video_avg_time_watched',period:'lifetime',values:[{value:23500}]}]};
 assert.equal(parseMetaMetric('facebook','total_video_avg_time_watched',body).value,23.5);
 assert.deepEqual(parseMetaMetric('instagram','views',{data:[]}),{status:'unavailable',value:null});
 assert.equal(parseMetaMetric('instagram','views',{data:[{name:'views',period:'lifetime',total_value:{value:0}}]}).value,0);
 assert.equal(parseMetaMetric('instagram','views',{data:[{name:'views',period:'day',values:[{value:5}]}]}).status,'unavailable');
 assert.equal(parseMetaMetric('instagram','views',{error:{code:190}}).status,'unavailable');
});
const names=['day','views','engagedViews','averageViewDuration','averageViewPercentage','shares'];
const body={columnHeaders:names.map(name=>({name})),rows:[['2026-12-02',100,60,32,53.3,0],['2026-12-01',80,40,30,50,null]]};
test('YouTube keeps calendar days, delay gaps and distinct view definitions',()=>{
 const r=parseYouTubeReport(body,range);assert.equal(r.status,'reported_days_only');assert.equal(r.days.length,2);assert.equal(r.days[0].date,'2026-12-01');assert.equal(r.days[0].metrics.shares.value,null);assert.equal(r.days[1].metrics.engagedViews.value,60);assert.equal(r.days[1].metrics.views.value,100);assert.equal(r.eligibleForHourlyOrganicCohort,false);
});
test('YouTube rejects duplicate/out-of-range days and ambiguous schemas',()=>{
 assert.equal(parseYouTubeReport({...body,rows:[body.rows[0],body.rows[0]]},range).status,'invalid');
 assert.equal(parseYouTubeReport({...body,rows:[['2026-12-08',100,60,32,53.3,0]]},range).status,'invalid');
 assert.equal(parseYouTubeReport({...body,columnHeaders:[...body.columnHeaders,{name:'views'}]},range).status,'unavailable');
 assert.equal(parseYouTubeReport({...body,rows:[]},range).status,'unavailable');
});
