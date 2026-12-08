// The real vault must never be unlocked by setting OAuth credentials in a preview.
export const OFFICIAL_ORIGIN='https://c-edi-palabras-que-despiertan.vercel.app';
export function permitsProductionVault({vercelEnv,origin}={}){
 return vercelEnv==='production'&&origin===OFFICIAL_ORIGIN;
}
export function safeVaultProbe(response,provider='youtube'){
 if(!['youtube','meta'].includes(provider))return {state:'unavailable',authenticatedRead:false};
 if(!response||response.error||!Array.isArray(response.data))return {state:'unavailable',authenticatedRead:false};
 if(response.data.length>1||response.data.some(r=>!r||r.provider!==provider))return {state:'unexpected',authenticatedRead:false};
 return {state:response.data.length===0?'empty':'record_exists',authenticatedRead:true};
}
