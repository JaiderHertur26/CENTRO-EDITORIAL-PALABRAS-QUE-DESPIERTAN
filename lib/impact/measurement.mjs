// R003: measurement contracts; never request tokens or perform HTTP here.
const metrics={
 instagram:{views:['views','count'],reach:['reach','count'],shares:['shares','count'],saves:['saved','count']},
 facebook:{averageWatchSeconds:['total_video_avg_time_watched','milliseconds']},
 youtube:{views:['views','count'],engagedViews:['engagedViews','count'],averageWatchSeconds:['averageViewDuration','seconds'],averageViewPercentage:['averageViewPercentage','percent'],shares:['shares','count']}
};
const id=(p,v)=>typeof v==='string'&&(p==='youtube'?/^[A-Za-z0-9_-]{11}$/:/^\d{5,30}$/).test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const scopes={instagram:['instagram_basic','instagram_manage_insights'],facebook:['pages_read_engagement','read_insights'],youtube:['https://www.googleapis.com/auth/yt-analytics.readonly','https://www.googleapis.com/auth/youtube.readonly']};
export function readiness(platform,verified,granted,expiresAt,now=Date.now()){
 if(!Object.hasOwn(scopes,platform))throw Error('PLATFORM');
 const required=scopes[platform],missing=required.filter(s=>!Array.isArray(granted)||!granted.includes(s));
 const state=verified!==true?'account_unverified':missing.length?'permission_missing':!Number.isFinite(expiresAt)?'expiry_unverified':expiresAt<=now?'expired':'eligible_for_read_test';
 return {platform,state,missing,liveVerified:false};
}
export function requestPlan(platform,videoId,range){
 if(!Object.hasOwn(metrics,platform)||!id(platform,videoId))throw Error('VIDEO_ID');
 if(platform==='youtube'){
  if(!date(range?.startDate)||!date(range?.endDate)||range.startDate>range.endDate)throw Error('DATE_RANGE');
  const u=new URL('https://youtubeanalytics.googleapis.com/v2/reports');
  u.search=new URLSearchParams({ids:'channel==MINE',filters:'video=='+videoId,dimensions:'day',metrics:Object.values(metrics.youtube).map(x=>x[0]).join(','),startDate:range.startDate,endDate:range.endDate}).toString();
  return [{method:'GET',url:u.href,period:'calendar_day',traffic:'all'}];
 }
 const endpoint=platform==='instagram'?'insights':'video_insights';
 return Object.values(metrics[platform]).map(([metric])=>{
  const u=new URL('https://graph.facebook.com/v26.0/'+videoId+'/'+endpoint);u.searchParams.set('metric',metric);
  return {method:'GET',url:u.href,metric,period:'lifetime',traffic:'all'};
 });
}
const unavailable=()=>({status:'unavailable',value:null});
function measurement(v,unit){
 if(!finite(v)||(unit==='count'&&!Number.isSafeInteger(v)))return unavailable();
 return {status:'available',value:unit==='milliseconds'?v/1000:v};
}
export function parseMetaMetric(platform,metric,body){
 if(platform!=='instagram'&&platform!=='facebook')throw Error('PLATFORM');
 const entry=Object.entries(metrics[platform]).find(([,v])=>v[0]===metric);
 if(!entry)throw Error('METRIC');
 if(body?.error||!Array.isArray(body?.data))return unavailable();
 const rows=body.data.filter(x=>x?.name===metric&&x.period==='lifetime');
 if(rows.length!==1)return unavailable();
 const r=rows[0],values=r.values;
 const hasTotal=!!r.total_value&&Object.hasOwn(r.total_value,'value');
 const hasSingle=Array.isArray(values)&&values.length===1&&Object.hasOwn(values[0]??{},'value');
 if(hasTotal===hasSingle)return unavailable();
 return measurement(hasTotal?r.total_value.value:values[0].value,entry[1][1]);
}
export function parseYouTubeReport(body,range){
 if(!date(range?.startDate)||!date(range?.endDate)||range.startDate>range.endDate)throw Error('DATE_RANGE');
 if(body?.error||!Array.isArray(body?.columnHeaders)||!Array.isArray(body?.rows))return {status:'unavailable',days:[]};
 const names=body.columnHeaders.map(x=>x?.name);
 if(names.length!==new Set(names).size||!names.includes('day')||!Object.values(metrics.youtube).every(([n])=>names.includes(n)))return {status:'unavailable',days:[]};
 const days=[],seen=new Set();
 for(const row of body.rows){
  const d=row?.[names.indexOf('day')];
  if(!Array.isArray(row)||row.length!==names.length||!date(d)||d<range.startDate||d>range.endDate||seen.has(d))return {status:'invalid',days:[]};
  seen.add(d);
  days.push({date:d,metrics:Object.fromEntries(Object.entries(metrics.youtube).map(([key,[n,u]])=>[key,measurement(row[names.indexOf(n)],u)]))});
 }
 return {status:days.length?'reported_days_only':'unavailable',days:days.sort((a,b)=>a.date.localeCompare(b.date)),traffic:'all',period:'calendar_day',eligibleForHourlyOrganicCohort:false};
}
