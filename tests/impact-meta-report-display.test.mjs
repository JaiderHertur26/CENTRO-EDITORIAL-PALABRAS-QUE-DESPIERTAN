import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeMetaPageReport} from '../lib/impact/meta-report-display.mjs';
const endTime='2026-12-07T08:00:00.000Z';
const report=(metric,value)=>({metric,platform:'facebook',level:'page',period:'day',traffic:'all',eligibleForVideoLearning:false,status:value===null?'unavailable':'reported_periods_only',observations:[{endTime,value,status:value===null?'unavailable':'available'}]});
const fixture=()=>({platform:'facebook',level:'page',source:'official-api',eligibleForVideoLearning:false,requestedStart:'2026-12-01',requestedEnd:'2026-12-07',reports:[report('page_media_view',0),report('page_total_media_view_unique',null)]});
test('page report display keeps zero and unavailable separate',()=>{
 const r=normalizeMetaPageReport(fixture());assert.equal(r.reports[0].observations[0].value,0);assert.equal(r.reports[1].observations[0].value,null);
});
test('page report display rejects mislabelled or malformed data',()=>{
 for(const patch of [{level:'video'},{source:'synthetic'},{eligibleForVideoLearning:true},{requestedStart:'2026-02-30'},{reports:[report('page_media_view',0),report('page_media_view',1)]},{reports:[report('page_media_view',-1),report('page_total_media_view_unique',1)]}]){
  assert.throws(()=>normalizeMetaPageReport({...fixture(),...patch}));
 }
 const f=fixture();f.reports[0].observations.push(f.reports[0].observations[0]);assert.throws(()=>normalizeMetaPageReport(f),/REPORT_OBSERVATION/);
});
