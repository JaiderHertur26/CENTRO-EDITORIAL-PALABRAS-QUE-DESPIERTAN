// An explicit reconnection is bound to the record observed before consent.
// Never uses the current record as an implicit authorization to overwrite it.
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const pkce=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{43,128}$/.test(s);
export function connectionIntent(mode,record,channelId){
 if(mode!=='connect'&&mode!=='reconnect')throw Error('INVALID_INTENT');
 if(mode==='connect'){if(record!==null)throw Error('EXISTING_CONNECTION');return 'new';}
 if(!record||record.account_id!==channelId||!uuid(record.revision))throw Error('RECONNECT_UNAVAILABLE');
 return record.revision;
}
export function assertExpectedRevision(intent,record,channelId){
 if(intent==='new'){if(record!==null)throw Error('VAULT_CONFLICT');return;}
 if(!uuid(intent)||!record||record.account_id!==channelId||record.revision!==intent)throw Error('VAULT_CONFLICT');
}
export function encodeIntent(state,verifier,owner,intent){
 if(!hex(state)||!pkce(verifier)||!uuid(owner)||(intent!=='new'&&!uuid(intent)))throw Error('INVALID_INTENT');
 return [state,verifier,owner,intent].join('.');
}
export function decodeIntent(cookie){
 const parts=typeof cookie==='string'?cookie.split('.'):[];
 if(parts.length!==4)return null;
 const [state,verifier,owner,intent]=parts;
 if(!hex(state)||!pkce(verifier)||!uuid(owner)||(intent!=='new'&&!uuid(intent)))return null;
 return {state,verifier,owner,intent};
}
