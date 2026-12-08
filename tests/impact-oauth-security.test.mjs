import test from 'node:test';
import assert from 'node:assert/strict';
import {signOAuthState,verifyOAuthState} from '../lib/impact/oauth-state.mjs';
import {sealMetaGrant,openMetaGrant} from '../lib/impact/meta-envelope.mjs';
import {openGrant} from '../lib/impact/credential-envelope.mjs';
const key='a'.repeat(64),state='b'.repeat(64),owner='10000000-0000-4000-8000-000000000001',revision='20000000-0000-4000-8000-000000000001',now=1796673600000;
const yt={state,owner,intent:'new',verifier:'v'.repeat(64)};
test('signed state rejects tampering, other sessions, expiry and provider substitution',()=>{
 const s=signOAuthState('youtube',yt,key,now);
 assert.deepEqual(verifyOAuthState('youtube',s,key,owner,state,now),{...yt,issuedAt:now});
 for(const args of [
 ['youtube',s,'c'.repeat(64),owner,state,now],
 ['youtube',s,key,revision,state,now],
 ['youtube',s,key,owner,'f'.repeat(64),now],
 ['youtube',s,key,owner,state,now+600000],
 ['youtube',s,key,owner,state,now-1],
 ['meta',s,key,owner,state,now],
 ['youtube',s.slice(0,-1)+(s.endsWith('A')?'B':'A'),key,owner,state,now]
 ])assert.equal(verifyOAuthState(...args),null);
});
test('Meta intent is revision-bound and cannot contain a YouTube verifier',()=>{
 const data={state,owner,intent:revision,verifier:null};
 const s=signOAuthState('meta',data,key,now);
 assert.deepEqual(verifyOAuthState('meta',s,key,owner,state,now),{...data,issuedAt:now});
 assert.throws(()=>signOAuthState('meta',yt,key,now),/STATE_FORMAT/);
});
test('Meta encryption binds application, configuration, page, Instagram and revision',()=>{
 const c={appId:'111111',configId:'222222',pageId:'333333',instagramId:'444444'},g={accessToken:'synthetic-access-only',expiresAt:now+3600000};
 const sealed=sealMetaGrant(g,key,c,revision);
 assert.deepEqual(openMetaGrant(sealed,key,c,revision),g);
 assert.ok(!sealed.includes(g.accessToken));assert.notEqual(sealed,sealMetaGrant(g,key,c,revision));
 for(const field of Object.keys(c))assert.throws(()=>openMetaGrant(sealed,key,{...c,[field]:'999999'},revision));
 assert.throws(()=>openMetaGrant(sealed,key,c,owner));assert.throws(()=>openMetaGrant(sealed,'c'.repeat(64),c,revision));
 assert.throws(()=>openGrant(sealed,key,'UC'+'a'.repeat(22),revision));
});
