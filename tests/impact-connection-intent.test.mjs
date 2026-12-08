import test from 'node:test';
import assert from 'node:assert/strict';
import {connectionIntent,assertExpectedRevision,encodeIntent,decodeIntent} from '../lib/impact/connection-intent.mjs';
const channel='UC'+'a'.repeat(22);
const revision='10000000-0000-4000-8000-000000000001';
const changed='10000000-0000-4000-8000-000000000002';
const record={account_id:channel,revision};
test('initial connection cannot replace an existing grant',()=>{
 assert.equal(connectionIntent('connect',null,channel),'new');
 assert.throws(()=>connectionIntent('connect',record,channel),/EXISTING_CONNECTION/);
 assert.throws(()=>assertExpectedRevision('new',record,channel),/VAULT_CONFLICT/);
});
test('explicit recovery is bound to the exact account and original revision',()=>{
 assert.equal(connectionIntent('reconnect',record,channel),revision);
 assert.doesNotThrow(()=>assertExpectedRevision(revision,record,channel));
 assert.throws(()=>assertExpectedRevision(revision,{...record,revision:changed},channel),/VAULT_CONFLICT/);
 assert.throws(()=>connectionIntent('reconnect',null,channel),/RECONNECT_UNAVAILABLE/);
 assert.throws(()=>connectionIntent('reconnect',record,'UC'+'b'.repeat(22)),/RECONNECT_UNAVAILABLE/);
});
test('consent intent cookie rejects malformed values and preserves owner and revision',()=>{
 const owner='20000000-0000-4000-8000-000000000001',state='a'.repeat(64),verifier='v'.repeat(64);
 const cookie=encodeIntent(state,verifier,owner,revision);
 assert.deepEqual(decodeIntent(cookie),{state,verifier,owner,intent:revision});
 assert.equal(decodeIntent(cookie+'.extra'),null);
 assert.equal(decodeIntent('bad'),null);
 assert.throws(()=>encodeIntent(state,verifier,owner,'replace-anything'));
 assert.throws(()=>connectionIntent('delete',record,channel));
});
