// Persistent, fail-closed lock. No expiry: a crashed token exchange can have
// changed upstream credentials even when the local write was not confirmed.
import {randomUUID} from 'node:crypto';
export async function withImpactOperation(db,provider,operation){
 if(!['youtube','meta'].includes(provider)||typeof operation!=='function')throw Error('IMPACT_LOCK_CONFIG');
 const lock_id=randomUUID();
 const acquired=await db.from('impact_operation_locks').insert({provider,lock_id});
 if(acquired.error)throw Error(acquired.error.code==='23505'?'IMPACT_OPERATION_BUSY':'IMPACT_LOCK_UNAVAILABLE');
 let mutationStarted=false,completed=false;
 const markMutation=()=>{mutationStarted=true;};
 try{
  const result=await operation(markMutation);
  completed=true;
  return result;
 }finally{
  // Before provider mutation, failures are safe to unlock. After mutation,
  // an ambiguous failure retains the lock for explicit operator reconciliation.
  if(completed||!mutationStarted){
   const release=await db.from('impact_operation_locks').delete().eq('provider',provider).eq('lock_id',lock_id).select('lock_id').maybeSingle();
   if(release.error||release.data?.lock_id!==lock_id)throw Error('IMPACT_LOCK_RELEASE_UNCONFIRMED');
  }
 }
}
