import {validateMetaDailyCloses} from './meta-period.mjs';
const expected=['page_media_view','page_total_media_view_unique'];
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function normalizeMetaPageReport(b){
 if(!b||b.platform!=='facebook'||b.level!=='page'||b.source!=='official-api'||b.eligibleForVideoLearning!==false||!validDay(b.requestedStart)||!validDay(b.requestedEnd)||b.requestedStart>=b.requestedEnd||Date.parse(b.requestedEnd)-Date.parse(b.requestedStart)>31*86400000||!Array.isArray(b.reports)||b.reports.length!==2)throw Error('REPORT_INVALID');
 const output=[];
 for(const metric of expected){
  const matches=b.reports.filter(r=>r?.metric===metric);
  if(matches.length!==1)throw Error('REPORT_METRIC');
  const r=matches[0];
  if(r.platform!=='facebook'||r.level!=='page'||r.period!=='day'||r.traffic!=='all'||r.eligibleForVideoLearning!==false||!['reported_periods_only','unavailable','query_failed'].includes(r.status)||!Array.isArray(r.observations))throw Error('REPORT_SCHEMA');
  if(r.status==='query_failed'&&(r.observations.length!==0||!/^META_(HTTP_[1-5][0-9]{2}|RESPONSE|REPORT_INVALID|PERIOD|QUERY_UNAVAILABLE)$/.test(r.reason??'')))throw Error('REPORT_FAILURE');
  const seen=new Set(),observations=[];
  for(const o of r.observations){
   if(typeof o?.endTime!=='string'||!Number.isFinite(Date.parse(o.endTime))||new Date(o.endTime).toISOString()!==o.endTime||seen.has(o.endTime)||!(o.value===null||Number.isSafeInteger(o.value)&&o.value>=0)||o.status!==(o.value===null?'unavailable':'available'))throw Error('REPORT_OBSERVATION');
   seen.add(o.endTime);observations.push({endTime:o.endTime,value:o.value});
  }
  if((r.status==='reported_periods_only')!==observations.some(o=>o.value!==null))throw Error('REPORT_STATUS');
  validateMetaDailyCloses(observations,b.requestedStart,b.requestedEnd);
  output.push({metric,reason:r.status==='query_failed'?r.reason:null,observations:observations.sort((a,b)=>a.endTime.localeCompare(b.endTime))});
 }
 return {requestedStart:b.requestedStart,requestedEnd:b.requestedEnd,reports:output};
}
