import test from 'node:test';
import assert from 'node:assert/strict';
import {validateMetaDailyCloses} from '../lib/impact/meta-period.mjs';
const obs=(...times)=>times.map(endTime=>({endTime}));
test('daily closes allow DST shifts and missing days, not a fabricated 24-hour grid',()=>{
 assert.equal(validateMetaDailyCloses(obs('2026-03-08T08:00:00.000Z','2026-03-09T07:00:00.000Z'),'2026-03-07','2026-03-10'),true);
 assert.equal(validateMetaDailyCloses([],'2026-12-01','2026-12-07'),true);
});
test('reject wrong period, duplicate local day and unverified midnight convention',()=>{
 for(const rows of [obs('2026-12-01T08:00:00.000Z'),obs('2026-12-08T08:00:00.000Z'),obs('2026-12-07T07:00:00.000Z'),obs('2026-12-07T08:00:00.000Z','2026-12-07T08:00:00.000Z')])assert.throws(()=>validateMetaDailyCloses(rows,'2026-12-01','2026-12-07'),/META_PERIOD/);
});
