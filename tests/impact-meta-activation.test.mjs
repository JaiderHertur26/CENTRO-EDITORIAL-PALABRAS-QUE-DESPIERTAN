import test from 'node:test';
import assert from 'node:assert/strict';
import {permitsMetaActivation} from '../lib/impact/meta-activation.mjs';
const base={vercelEnv:'production',enabled:'1',appId:'123456',publishingAppId:'987654',configId:'234567',secretConfigured:true,vaultKey:'a'.repeat(64),youtubeKey:'b'.repeat(64)};
test('activation requires separate app, distinct keys, approved deployment and explicit flag',()=>{
 assert.equal(permitsMetaActivation(base),true);
 for(const patch of [{vercelEnv:'preview'},{enabled:'0'},{appId:base.publishingAppId},{appId:'2572239026621118'},{publishingAppId:''},{configId:'bad'},{secretConfigured:false},{vaultKey:'bad'},{youtubeKey:undefined},{youtubeKey:'A'.repeat(64)}])assert.equal(permitsMetaActivation({...base,...patch}),false);
});
