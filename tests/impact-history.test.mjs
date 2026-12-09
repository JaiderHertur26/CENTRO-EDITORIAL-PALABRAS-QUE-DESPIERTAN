import test from 'node:test';import assert from 'node:assert/strict';import {historyRows,historyAnalysis} from '../lib/impact/history.mjs';
test('persist confirmed values only and exclude unfinished calendar days',()=>{
 const rows=historyRows({youtube:{level:'channel',period:'calendar_day',traffic:'all',eligibleForVideoLearning:false,rows:[{date:'2026-12-07',views:0,estimatedMinutesWatched:0},{date:'2026-12-09',views:15,estimatedMinutesWatched:1}]}},'2026-12-09T19:00:00.000Z','2026-12-09');
 assert.equal(rows.length,1);assert.equal(rows[0].metrics.views,0);assert.equal(rows[0].period_key,'2026-12-07');
});
test('compare only consecutive full weeks and same-age distinct reels',()=>{
 const rows=Array.from({length:14},(_,i)=>({platform:'youtube',entity_key:'channel',period_key:'2026-12-'+String(i+1).padStart(2,'0'),observed_at:'2026-12-16T19:00:00Z',source:'official-api',traffic:'all',metrics:{views:i<7?10:20}}));
 const a=historyAnalysis(rows);assert.equal(a.youtube.ready,true);assert.equal(a.youtube.previous,70);assert.equal(a.youtube.recent,140);assert.equal(a.organicLearning,false);assert.equal(historyAnalysis(rows.slice(1)).youtube.ready,false);
 const reels=Array.from({length:6},(_,i)=>({platform:'instagram',entity_key:String(123450+i),period_key:'2026-12-02',published_at:'2026-12-01T18:00:00Z',observed_at:'2026-12-02T18:00:00Z',source:'official-api',traffic:'all',metrics:{views:100,shares:i===5?4:2}}));
 const c=historyAnalysis(reels).instagram[0];assert.equal(c.ready,true);assert.equal(c.peers,5);assert.equal(c.actual,0.04);assert.equal(c.baseline,0.02);
});
