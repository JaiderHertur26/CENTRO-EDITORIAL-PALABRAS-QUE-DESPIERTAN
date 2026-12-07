// Encrypted server-side record. The key is supplied by the deployed server, never by a request.
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
const platform='youtube';
function context(account,revision){
 if(typeof account!=='string'||!/^UC[A-Za-z0-9_-]{22}$/.test(account)||typeof revision!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(revision))throw Error('VAULT_CONTEXT');
 return Buffer.from('pqd-impact:1:'+platform+':'+account+':'+revision);
}
function keyBytes(key){if(typeof key!=='string'||!/^[0-9a-f]{64}$/i.test(key))throw Error('VAULT_KEY');return Buffer.from(key,'hex');}
export function sealGrant(grant,key,account,revision){
 const aad=context(account,revision),iv=randomBytes(12);
 const plain=Buffer.from(JSON.stringify(grant));
 if(plain.length>32768)throw Error('VAULT_SIZE');
 const cipher=createCipheriv('aes-256-gcm',keyBytes(key),iv);
 cipher.setAAD(aad);
 const data=Buffer.concat([cipher.update(plain),cipher.final()]);
 return ['v1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),data.toString('base64url')].join('.');
}
export function openGrant(envelope,key,account,revision){
 if(typeof envelope!=='string'||envelope.length>50000)throw Error('VAULT_FORMAT');
 const [version,i,t,d,...rest]=envelope.split('.');
 if(version!=='v1'||rest.length||![i,t,d].every(x=>typeof x==='string'&&/^[A-Za-z0-9_-]+$/.test(x)))throw Error('VAULT_FORMAT');
 const iv=Buffer.from(i,'base64url'),tag=Buffer.from(t,'base64url'),data=Buffer.from(d,'base64url');
 if(iv.length!==12||tag.length!==16||!data.length)throw Error('VAULT_FORMAT');
 const decipher=createDecipheriv('aes-256-gcm',keyBytes(key),iv);
 decipher.setAAD(context(account,revision));decipher.setAuthTag(tag);
 return JSON.parse(Buffer.concat([decipher.update(data),decipher.final()]).toString('utf8'));
}
