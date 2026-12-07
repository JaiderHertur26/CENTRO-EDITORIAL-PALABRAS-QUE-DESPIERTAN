import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSnapshot, validateSnapshot, reviewManifest } from '../lib/impact/engine.mjs';
const base = {platform:'instagram',accountId:'account-a',videoId:'current',definition:'avg-watch-v1',viewDefinition:'views-v1',source:'native-export',traffic:'organic',windowHours:24,durationSeconds:60,views:200,averageWatchSeconds:36,publishedAt:'2026-12-01T00:00:00Z',observedAt:'2026-12-02T00:00:00Z',shares:10};
const history = Array.from({length:5},(_,i)=>({...base,videoId:'peer-'+i,averageWatchSeconds:24,shares:4}));
test('compares only homogeneous records and returns descriptive result',()=>{
 const result=analyzeSnapshot(base,[...history,{...base,videoId:'other',platform:'youtube',averageWatchSeconds:1}]);
 assert.equal(result.status,'descriptive');assert.equal(result.cohortSize,5);assert.equal(result.retention,.6);assert.equal(result.baseline,.4);assert.equal(result.signal,'above_baseline');assert.equal(result.shareRate,.05);assert.equal(result.automaticSpend,false);
});
test('missing and invalid observations never become zero',()=>{
 assert.equal(validateSnapshot({...base,averageWatchSeconds:null}),false);
 assert.equal(validateSnapshot({...base,observedAt:'2026-12-01T00:00:00Z'}),false);
 assert.equal(analyzeSnapshot({...base,shares:null},history).shareRate,null);
});
test('small samples, paid traffic, duplicates and incompatible definitions are excluded',()=>{
 assert.equal(analyzeSnapshot({...base,views:99},history).reason,'low_sample');
 assert.equal(analyzeSnapshot({...base,traffic:'all'},history).reason,'organic_breakdown_unavailable');
 assert.equal(analyzeSnapshot(base,Array(10).fill(history[0])).reason,'small_cohort');
 assert.equal(analyzeSnapshot(base,history.map(h=>({...h,viewDefinition:'other'}))).reason,'small_cohort');
 assert.equal(analyzeSnapshot(base,history.map(h=>({...h,accountId:'other'}))).reason,'small_cohort');
});
test('historical leakage and replay are handled',()=>{
 assert.equal(analyzeSnapshot(base,history.map(h=>({...h,publishedAt:'2026-12-03T00:00:00Z',observedAt:'2026-12-04T00:00:00Z'}))).reason,'small_cohort');
 assert.equal(analyzeSnapshot({...base,averageWatchSeconds:72},history).retention,1.2);
});
const manifest={reflectionId:'PD-test',title:'Ejemplo',biblicalReference:'Lc 1,26',liturgicalDay:'Ejemplo de prueba',approvedScript:'Texto de prueba',approvalId:'approval-test',civilDate:'2026-12-07',videoSha256:'a'.repeat(64),editorialApproved:true,durationSeconds:60,aspectRatio:'9:16'};
test('manifest cannot authorize automatic publication or spending',()=>{
 const result=reviewManifest(manifest);assert.equal(result.status,'eligible_for_draft_review');assert.equal(result.requiresTrustedApprovalVerification,true);assert.equal(result.automaticPublication,false);assert.equal(result.automaticSpend,false);
});
test('missing approval, invalid date, wrong format and hash block eligibility',()=>{
 const result=reviewManifest({...manifest,editorialApproved:false,civilDate:'2026-02-30',videoSha256:'x',aspectRatio:'16:9'});
 assert.equal(result.status,'blocked');for(const k of ['editorialApproved','civilDate','videoSha256','aspectRatio'])assert.ok(result.missing.includes(k));
 assert.equal(reviewManifest(null).status,'blocked');
});
