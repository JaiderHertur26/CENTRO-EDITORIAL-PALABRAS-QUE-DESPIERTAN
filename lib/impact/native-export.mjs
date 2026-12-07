// R004: normalized observations from official dashboard exports, pending human reconciliation.
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const keys=(o,expected)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===expected.slice().sort().join(',');
const id=(p,v)=>typeof v==='string'&&(p==='youtube'?/^[A-Za-z0-9_-]{11}$/:/^\d{5,30}$/).test(v);
const account=(p,v)=>typeof v==='string'&&(p==='youtube'?/^UC[A-Za-z0-9_-]{22}$/:/^\d{5,30}$/).test(v);
const instant=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v.replace(/Z$/,v.includes('.')?'Z':'.000Z');
const allowed={
 instagram:{views:'count',reach:'count',shares:'count',saves:'count',averageWatchSeconds:'seconds'},
 facebook:{views:'count',reach:'count',shares:'count',averageWatchSeconds:'seconds'},
 youtube:{views:'count',engagedViews:'count',shares:'count',averageWatchSeconds:'seconds',averageViewPercentage:'percent'}
};
export function normalizeExport(payload,sourceBytes,now=Date.now()){
 if(!Buffer.isBuffer(sourceBytes)||!sourceBytes.length||sourceBytes.length>20*1024*1024)throw Error('SOURCE_SIZE');
 if(!keys(payload,['version','platform','accountId','exportedAt','sourceSha256','observations'])||payload.version!==1||!Object.hasOwn(allowed,payload.platform)||!account(payload.platform,payload.accountId)||!instant(payload.exportedAt)||Date.parse(payload.exportedAt)>now+300000||payload.sourceSha256!==hash(sourceBytes)||!Array.isArray(payload.observations)||!payload.observations.length||payload.observations.length>500)throw Error('INVALID_EXPORT');
 const seen=new Set(),rows=[];
 for(const o of payload.observations){
  if(!keys(o,['videoId','periodStart','periodEnd','traffic','metrics'])||!id(payload.platform,o.videoId)||!instant(o.periodStart)||!instant(o.periodEnd)||Date.parse(o.periodStart)>=Date.parse(o.periodEnd)||Date.parse(o.periodEnd)>Date.parse(payload.exportedAt)||!['all','organic','paid','unknown'].includes(o.traffic)||!Array.isArray(o.metrics)||!o.metrics.length||o.metrics.length>20)throw Error('INVALID_OBSERVATION');
  for(const m of o.metrics){
   if(!keys(m,['name','unit','value','definition'])||!Object.hasOwn(allowed[payload.platform],m.name)||allowed[payload.platform][m.name]!==m.unit||typeof m.definition!=='string'||!/^[-a-zA-Z0-9_.:]{1,80}$/.test(m.definition)||!(m.value===null||(typeof m.value==='number'&&Number.isFinite(m.value)&&m.value>=0&&(m.unit!=='count'||Number.isSafeInteger(m.value)))))throw Error('INVALID_METRIC');
   const key=JSON.stringify([payload.platform,payload.accountId,o.videoId,o.periodStart,o.periodEnd,o.traffic,m.name,m.definition]);
   if(seen.has(key))throw Error('DUPLICATE_METRIC');
   seen.add(key);rows.push({key:hash(key),videoId:o.videoId,periodStart:o.periodStart,periodEnd:o.periodEnd,traffic:o.traffic,...m});
  }
 }
 return {status:'pending_reconciliation',source:'native-export',sourceSha256:payload.sourceSha256,platform:payload.platform,accountId:payload.accountId,exportedAt:payload.exportedAt,rows,verifiedAgainstNativeDashboard:false,eligibleForLearning:false,automaticSpend:false,automaticPublication:false};
}
