import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeLocks} from '../lib/impact/lock-diagnostic.mjs';
const now=Date.parse('2026-12-07T20:00:00Z'),created_at='2026-12-07T19:00:00Z';
test('diagnostic distinguishes clear and blocked without exposing identifier',()=>{
 assert.equal(summarizeLocks({data:[]},now).youtube.state,'clear');
 const result=summarizeLocks({data:[{provider:'youtube',created_at,lock_id:'synthetic-private-id'}]},now);
 assert.equal(result.verified,true);assert.equal(result.youtube.state,'blocked');assert.equal(result.meta.state,'clear');assert.ok(!JSON.stringify(result).includes('synthetic-private-id'));
});
test('invalid or inaccessible state is unknown, never clear',()=>{
 for(const input of [null,{error:{code:'42501'}},{data:[{provider:'other',created_at}]},{data:[{provider:'meta',created_at:'invalid'}]},{data:[{provider:'meta',created_at},{provider:'meta',created_at}]}]){const r=summarizeLocks(input,now);assert.equal(r.verified,false);assert.equal(r.meta.state,'unknown');}
});
