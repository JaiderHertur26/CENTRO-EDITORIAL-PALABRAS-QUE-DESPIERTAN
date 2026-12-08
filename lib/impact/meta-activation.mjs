import {OFFICIAL_ORIGIN,permitsProductionVault} from './deployment-boundary.mjs';
const id=v=>typeof v==='string'&&/^\d{5,30}$/.test(v);
const key=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
export function permitsMetaActivation({vercelEnv,enabled,appId,publishingAppId,configId,secretConfigured,vaultKey,youtubeKey}={}){
 return permitsProductionVault({vercelEnv,origin:OFFICIAL_ORIGIN})&&enabled==='1'&&id(publishingAppId)&&id(appId)&&appId!==publishingAppId&&appId!=='2572239026621118'&&id(configId)&&secretConfigured===true&&key(vaultKey)&&key(youtubeKey)&&vaultKey.toLowerCase()!==youtubeKey.toLowerCase();
}
