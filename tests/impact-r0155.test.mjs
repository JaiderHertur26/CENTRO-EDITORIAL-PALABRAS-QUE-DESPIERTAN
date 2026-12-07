import test from 'node:test';
import assert from 'node:assert/strict';
import {parseR0155,inspectMedia,preflight} from '../lib/impact/r0155.mjs';
const x={source:'MENSAJES LECTURAS HOY',date:'2026-12-07',title:'Ejemplo de prueba',reference:'Lc 1,26',day:'Ejemplo liturgico 2026',script:'Un texto de prueba.\nSe conserva literal.'};
const probe={streams:[{codec_type:'video',codec_name:'h264',width:1080,height:1920,avg_frame_rate:'30/1'},{codec_type:'audio',codec_name:'aac'}],format:{duration:'60.000'}};
test('R0155 preserves the original script and stable digest across key order and BOM',()=>{
 const a=parseR0155(JSON.stringify(x),x.date);
 const b=parseR0155('\uFEFF'+JSON.stringify(Object.fromEntries(Object.entries(x).reverse())),x.date);
 assert.equal(a.canonical.script,x.script);assert.equal(a.deliveryHash,b.deliveryHash);assert.equal(a.scriptHash,b.scriptHash);
});
test('R0155 rejects mismatch, false dates, extra keys, missing fields and controls',()=>{
 for(const [v,date] of [[x,'2026-12-08'],[{...x,date:'2026-02-30'},'2026-02-30'],[{...x,approved:true},x.date],[{...x,script:''},x.date],[{...x,day:'2025'},x.date],[{...x,script:'x\u0000'},x.date]])assert.throws(()=>parseR0155(JSON.stringify(v),date));
});
test('format metadata and digest required; not sufficient to certify editorial approval',()=>{
 const d=parseR0155(JSON.stringify(x),x.date),m=inspectMedia(probe,'a'.repeat(64));
 assert.equal(m.formatValid,true);
 const r=preflight(d,m);assert.equal(r.status,'awaiting_verified_binding_and_approval');assert.equal(r.approvalVerified,false);assert.equal(r.mediaBindingVerified,false);assert.equal(r.automaticPublication,false);assert.equal(r.automaticSpend,false);
});
test('rejects wrong duration, wrong aspect, missing audio and invalid digest',()=>{
 assert.equal(inspectMedia({...probe,format:{duration:'59'}},'a'.repeat(64)).formatValid,false);
 assert.equal(inspectMedia({...probe,streams:[{...probe.streams[0],width:1920,height:1080},probe.streams[1]]},'a'.repeat(64)).formatValid,false);
 assert.equal(inspectMedia({...probe,streams:[probe.streams[0]]},'a'.repeat(64)).formatValid,false);
 assert.equal(inspectMedia(probe,'x').formatValid,false);
});
