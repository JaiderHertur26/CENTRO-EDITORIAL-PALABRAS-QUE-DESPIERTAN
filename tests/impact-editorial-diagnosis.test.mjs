import test from 'node:test';
import assert from 'node:assert/strict';
import {editorialImpactDiagnosis} from '../lib/impact/editorial-diagnosis.mjs';
test('valid channel and reel data produce actionable descriptive advice, never organic claims',()=>{
 const youtube={level:'channel',period:'calendar_day',eligibleForVideoLearning:false,rows:[{date:'2026-12-06',views:12,estimatedMinutesWatched:1}]};
 const instagram={platform:'instagram',level:'video',source:'official-api',period:'lifetime',traffic:'all',eligibleForVideoLearning:false,status:'reported',mediaId:'123456',publishedAt:'2026-12-08T18:33:43Z',metrics:{views:{status:'available',value:137},reach:{status:'available',value:109},shares:{status:'available',value:1},saved:{status:'available',value:0}}};
 const r=editorialImpactDiagnosis({youtube,instagram});
 assert.equal(r.confirmed,2);assert.match(r.results[0].detail,/12 visualizaciones/);assert.match(r.results[2].action,/invitación natural/);
 assert.equal(r.automaticPublication,false);assert.equal(r.automaticSpend,false);
 assert.match(r.learning,/pendiente/);
 assert.equal(editorialImpactDiagnosis({instagram:{...instagram,traffic:'organic'}}).confirmed,0);
});
test('missing metrics are not zero and do not generate performance claims',()=>{
 const r=editorialImpactDiagnosis({});
 assert.equal(r.confirmed,0);assert.ok(r.results.every(x=>!x.confirmed));assert.ok(r.results.every(x=>x.action.includes('ausencia')));
});

test('Facebook comparison excludes future period closes and missing values',()=>{
 const report=(metric,values)=>({platform:'facebook',level:'page',metric,period:'day',traffic:'all',eligibleForVideoLearning:false,status:'reported_periods_only',observations:values.map(([endTime,value])=>({endTime,value,status:value===null?'unavailable':'available'}))});
 const facebook={platform:'facebook',level:'page',source:'official-api',eligibleForVideoLearning:false,requestedStart:'2026-12-02',requestedEnd:'2026-12-09',reports:[report('page_media_view',[['2026-12-07T08:00:00.000Z',132],['2026-12-08T08:00:00.000Z',7],['2026-12-09T08:00:00.000Z',250]]),report('page_total_media_view_unique',[['2026-12-08T08:00:00.000Z',4]])]};
 const r=editorialImpactDiagnosis({facebook},Date.parse('2026-12-09T03:00:00Z'));
 assert.equal(r.confirmed,1);assert.match(r.results[1].detail,/7 visualizaciones/);assert.doesNotMatch(r.results[1].detail,/250/);
});
