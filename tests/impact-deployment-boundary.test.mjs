import test from 'node:test';
import assert from 'node:assert/strict';
import {OFFICIAL_ORIGIN,permitsProductionVault,safeVaultProbe} from '../lib/impact/deployment-boundary.mjs';
test('production vault requires deployment environment and exact approved origin',()=>{
 assert.equal(permitsProductionVault({vercelEnv:'production',origin:OFFICIAL_ORIGIN}),true);
 for(const vercelEnv of ['preview','development',undefined,''])assert.equal(permitsProductionVault({vercelEnv,origin:OFFICIAL_ORIGIN}),false);
 for(const origin of [undefined,'http://localhost:3000',OFFICIAL_ORIGIN+'.example.test',OFFICIAL_ORIGIN+'/','https://preview.vercel.app'])assert.equal(permitsProductionVault({vercelEnv:'production',origin}),false);
});
test('authenticated vault probe never claims access for errors or malformed replies',()=>{
 assert.deepEqual(safeVaultProbe({data:[],error:null}),{state:'empty',authenticatedRead:true});
 assert.deepEqual(safeVaultProbe({data:[{provider:'youtube'}],error:null}),{state:'record_exists',authenticatedRead:true});
 for(const r of [undefined,{error:{code:'42501'},data:null},{data:null},{data:[{provider:'other'}]},{data:[{provider:'youtube'},{provider:'youtube'}]}])assert.equal(safeVaultProbe(r).authenticatedRead,false);
});

test('Meta and YouTube diagnostics accept only their own provider',()=>{
 assert.deepEqual(safeVaultProbe({data:[{provider:'meta'}]},'meta'),{state:'record_exists',authenticatedRead:true});
 assert.equal(safeVaultProbe({data:[{provider:'youtube'}]},'meta').authenticatedRead,false);
 assert.equal(safeVaultProbe({data:[{provider:'meta'}]},'youtube').authenticatedRead,false);
 assert.equal(safeVaultProbe({data:[]},'other').authenticatedRead,false);
});
