// Dedicated Meta envelope, bound to the approved page, Instagram account and revision.
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
const id=v=>typeof v==='string'&&/^\d{5,30}$/.test(v);
function aad(c,revision){
 if(!id(c?.appId)||!id(c?.configId)||!id(c?.pageId)||!id(c?.instagramId)||typeof revision!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(revision)))throw Error('META_VAULT_CONTEXT');
 return Buffer.from(['pqd-impact:meta:v1',c.appId,c.configId,c.pageId,c.instagramId,revision].join(':'));
}
function key(k){if(typeof k!=='string'||!/^[a-f0-9]{64}$/i.test(k))throw Error('META_VAULT_KEY');return Buffer.from(k,'hex');}
export function sealMetaGrant(grant,k,c,revision){
 const plain=Buffer.from(JSON.stringify(grant));
 if(plain.length>32768)throw Error('META_VAULT_SIZE');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(k),iv);
 cipher.setAAD(aad(c,revision));
 const encrypted=Buffer.concat([cipher.update(plain),cipher.final()]);
 return ['m1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),encrypted.toString('base64url')].join('.');
}
export function openMetaGrant(envelope,k,c,revision){
 if(typeof envelope!=='string'||envelope.length>50000)throw Error('META_VAULT_FORMAT');
 const [v,...parts]=envelope.split('.');
 if(v!=='m1'||parts.length!==3||parts.some(p=>!(/^[A-Za-z0-9_-]+$/.test(p))))throw Error('META_VAULT_FORMAT');
 const [iv,tag,data]=parts.map(p=>Buffer.from(p,'base64url'));
 if(iv.length!==12||tag.length!==16||!data.length||[iv,tag,data].some((p,i)=>p.toString('base64url')!==parts[i]))throw Error('META_VAULT_FORMAT');
 const decipher=createDecipheriv('aes-256-gcm',key(k),iv);
 decipher.setAAD(aad(c,revision));decipher.setAuthTag(tag);
 return JSON.parse(Buffer.concat([decipher.update(data),decipher.final()]).toString('utf8'));
}
