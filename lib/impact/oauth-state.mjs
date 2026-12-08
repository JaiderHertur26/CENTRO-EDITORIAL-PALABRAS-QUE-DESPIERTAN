// Server-only, provider-separated, authenticated short-lived OAuth intent.
// Cookie deletion is not a distributed replay lock; provider codes are single-use.
import {createHmac,timingSafeEqual} from 'node:crypto';
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const state=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const provider=p=>p==='youtube'||p==='meta';
const keyBytes=k=>{if(typeof k!=='string'||!/^[a-f0-9]{64}$/i.test(k))throw Error('STATE_KEY');return Buffer.from(k,'hex');};
const mac=(p,k,b)=>createHmac('sha256',keyBytes(k)).update('pqd-impact-oauth-state:v1:'+p+':'+b).digest();
function valid(p,d){
 return provider(p)&&d&&Object.keys(d).sort().join(',')==='intent,issuedAt,owner,state,verifier'&&state(d.state)&&uuid(d.owner)&&(d.intent==='new'||uuid(d.intent))&&Number.isSafeInteger(d.issuedAt)&&d.issuedAt>0&&(p==='meta'?d.verifier===null:typeof d.verifier==='string'&&/^[A-Za-z0-9_-]{43,128}$/.test(d.verifier));
}
export function signOAuthState(p,d,k,now=Date.now()){
 const data={...d,issuedAt:now};
 if(!valid(p,data))throw Error('STATE_FORMAT');
 const b=Buffer.from(JSON.stringify(data)).toString('base64url');
 return b+'.'+mac(p,k,b).toString('base64url');
}
export function verifyOAuthState(p,value,k,expectedOwner,expectedState,now=Date.now()){
 try{
  if(!provider(p)||!uuid(expectedOwner)||!state(expectedState)||typeof value!=='string'||value.length>2048||!Number.isSafeInteger(now))return null;
  const parts=value.split('.');if(parts.length!==2||parts.some(x=>!(/^[A-Za-z0-9_-]+$/.test(x))))return null;
  const [b,t]=parts,tag=Buffer.from(t,'base64url'),expected=mac(p,k,b);
  if(tag.length!==expected.length||tag.toString('base64url')!==t||!timingSafeEqual(tag,expected))return null;
  const raw=Buffer.from(b,'base64url');if(raw.toString('base64url')!==b)return null;
  const d=JSON.parse(raw.toString('utf8'));
  if(!valid(p,d)||d.owner!==expectedOwner||d.issuedAt>now||now-d.issuedAt>=600000||!timingSafeEqual(Buffer.from(d.state,'hex'),Buffer.from(expectedState,'hex')))return null;
  return d;
 }catch{return null;}
}
