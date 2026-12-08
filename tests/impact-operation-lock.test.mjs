import test from 'node:test';
import assert from 'node:assert/strict';
import {withImpactOperation} from '../lib/impact/operation-lock.mjs';
function fixture(){
 const locks=new Map();
 const db={from(table){
  assert.equal(table,'impact_operation_locks');
  return {
   async insert(row){if(locks.has(row.provider))return {error:{code:'23505'}};locks.set(row.provider,row.lock_id);return {error:null};},
   delete(){let provider,id;const q={eq(k,v){if(k==='provider')provider=v;else if(k==='lock_id')id=v;else throw Error('BAD_FIELD');return q;},select(k){assert.equal(k,'lock_id');return q;},async maybeSingle(){if(locks.get(provider)!==id)return {data:null,error:null};locks.delete(provider);return {data:{lock_id:id},error:null};}};return q;}
  };
 }};
 return {db,locks};
}
test('same provider is serialized; another provider can operate independently',async()=>{
 const {db,locks}=fixture();let release;
 const pending=new Promise(r=>{release=r;});
 const first=withImpactOperation(db,'youtube',async mark=>{mark();await pending;return 42;});
 await Promise.resolve();
 await assert.rejects(withImpactOperation(db,'youtube',()=>{throw Error('MUST_NOT_RUN');}),/IMPACT_OPERATION_BUSY/);
 assert.equal(await withImpactOperation(db,'meta',async()=>7),7);
 release();assert.equal(await first,42);assert.equal(locks.size,0);
});
test('pre-mutation failure releases; ambiguous post-mutation failure retains lock',async()=>{
 const {db,locks}=fixture();
 await assert.rejects(withImpactOperation(db,'youtube',async()=>{throw Error('NO_GRANT');}),/NO_GRANT/);
 assert.equal(locks.size,0);
 await assert.rejects(withImpactOperation(db,'youtube',async mark=>{mark();throw Error('PROVIDER_UNCERTAIN');}),/PROVIDER_UNCERTAIN/);
 assert.equal(locks.size,1);
 await assert.rejects(withImpactOperation(db,'youtube',async()=>0),/IMPACT_OPERATION_BUSY/);
});
test('invalid provider and failed release cannot report success',async()=>{
 const {db,locks}=fixture();
 await assert.rejects(withImpactOperation(db,'other',async()=>0),/IMPACT_LOCK_CONFIG/);
 await assert.rejects(withImpactOperation(db,'meta',async()=>{locks.set('meta','other-revision');return 1;}),/IMPACT_LOCK_RELEASE_UNCONFIRMED/);
 assert.equal(locks.get('meta'),'other-revision');
});
