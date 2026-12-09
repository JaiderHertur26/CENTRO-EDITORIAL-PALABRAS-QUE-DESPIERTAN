// Store only numerical observations from the official provider adapters.
// Never substitute missing data with zero; never label total traffic as organic.
import {normalizeMetaPageReport} from './meta-report-display.mjs';
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const count=v=>Number.isSafeInteger(v)&&v>=0;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const instant=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const clean=(r,keys)=>Object.fromEntries(keys.filter(k=>number(r?.[k])).map(k=>[k,r[k]]));
const channelKeys=['views','estimatedMinutesWatched'];
const videoKeys=['views','engagedViews','averageWatchSeconds','averageViewPercentage','shares'];
const igKeys=['views','reach','shares','saved'];
export function historyRows({youtube,facebook,instagram=[],videos=[]},observedAt,pacificToday){
 if(!instant(observedAt)||!day(pacificToday))throw Error('HISTORY_TIME');
 const now=Date.parse(observedAt),rows=new Map();
 const add=(platform,entity_key,period_key,metrics,published_at=null)=>{
  if(!Object.keys(metrics).length)return;
  const key=[platform,entity_key,period_key].join('|'),prev=rows.get(key);
  rows.set(key,{platform,entity_key,period_key,observed_at:observedAt,published_at,source:'official-api',traffic:'all',metrics:{...prev?.metrics,...metrics}});
 };
 if(youtube?.level==='channel'&&youtube.period==='calendar_day'&&youtube.traffic==='all'&&youtube.eligibleForVideoLearning===false&&Array.isArray(youtube.rows)){
  for(const r of youtube.rows)if(day(r.date)&&r.date<pacificToday&&count(r.views)&&count(r.estimatedMinutesWatched))add('youtube','channel',r.date,clean(r,channelKeys));
 }
 try{
  const f=normalizeMetaPageReport(facebook);
  for(const r of f.reports)for(const o of r.observations)if(count(o.value)&&Date.parse(o.endTime)<=now)add('facebook','page',o.endTime,{[r.metric]:o.value});
 }catch{/* invalid or unavailable provider report is not a zero */}
 for(const r of instagram){
  if(r?.platform!=='instagram'||r.level!=='video'||r.source!=='official-api'||r.period!=='lifetime'||r.traffic!=='all'||r.eligibleForVideoLearning!==false||r.status!=='reported'||!/^\d{5,30}$/.test(r.mediaId??'')||!instant(r.publishedAt)||Date.parse(r.publishedAt)>now)continue;
  const m=Object.fromEntries(igKeys.filter(k=>r.metrics?.[k]?.status==='available'&&count(r.metrics[k].value)).map(k=>[k,r.metrics[k].value]));
  const hour=new Date(Math.floor(now/3600000)*3600000).toISOString();
  add('instagram',r.mediaId,hour,m,r.publishedAt);
 }
 for(const v of videos){
  if(v?.level!=='video'||v.period!=='calendar_day'||v.traffic!=='all'||v.eligibleForVideoLearning!==false||v.status!=='reported_days_only'||!(/^[A-Za-z0-9_-]{11}$/.test(v.videoId??''))||!instant(v.publishedAt)||Date.parse(v.publishedAt)>now||!Array.isArray(v.rows))continue;
  for(const r of v.rows)if(day(r.date)&&r.date<pacificToday)add('youtube',v.videoId,r.date,clean(r,videoKeys),v.publishedAt);
 }
 return [...rows.values()];
}
const sum=(r,key)=>r.reduce((n,x)=>n+x.metrics[key],0);
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2};
function trend(rows,key){
 const a=rows.filter(r=>count(r.metrics?.[key])).sort((x,y)=>x.period_key.localeCompare(y.period_key));
 const last=a.slice(-14);
 if(last.length<14)return {days:last.length,ready:false};
 // Only compare two complete, consecutive seven-day windows. Meta timestamps
 // can shift by an hour at DST; compare the UTC calendar labels, not 24h milliseconds.
 const dates=last.map(r=>r.period_key.slice(0,10));
 if(new Set(dates).size!==14||dates.some((d,i)=>i&&Date.parse(d)-Date.parse(dates[i-1])!==86400000))return {days:last.length,ready:false};
 return {ready:true,days:14,previous:sum(last.slice(0,7),key),recent:sum(last.slice(7),key)};
}
export function historyAnalysis(input=[]){
 const rows=Array.isArray(input)?input.filter(r=>r?.source==='official-api'&&r.traffic==='all'&&r.metrics&&instant(r.observed_at)):[],by=p=>rows.filter(r=>r.platform===p);
 const y=trend(by('youtube').filter(r=>r.entity_key==='channel'),'views'),f=trend(by('facebook').filter(r=>r.entity_key==='page'),'page_media_view');
 // Compare Instagram reels at the same elapsed observation age, with >=100
 // views, distinct media and at least five peers. All traffic, descriptive only.
 const cohorts=[];
 for(const target of [24,72]){
  const per=new Map();
  for(const r of by('instagram')){
   if(!instant(r.published_at)||!count(r.metrics.views)||r.metrics.views<100||!count(r.metrics.shares))continue;
   const age=(Date.parse(r.observed_at)-Date.parse(r.published_at))/3600000;
   if(Math.abs(age-target)>2)continue;
   const prev=per.get(r.entity_key);
   if(!prev||Math.abs(age-target)<prev.distance)per.set(r.entity_key,{r,distance:Math.abs(age-target)});
  }
  const a=[...per.values()].map(x=>x.r).sort((x,y)=>Date.parse(x.published_at)-Date.parse(y.published_at));
  if(a.length>=6){const latest=a.at(-1),peers=a.slice(0,-1);const actual=latest.metrics.shares/latest.metrics.views,base=median(peers.map(x=>x.metrics.shares/x.metrics.views));cohorts.push({hours:target,ready:true,peers:peers.length,actual,baseline:base,signal:actual>base?'above':actual<base?'below':'equal'});}
  else cohorts.push({hours:target,ready:false,peers:Math.max(0,a.length-1)});
 }
 return {observations:rows.length,youtube:y,facebook:f,instagram:cohorts,organicLearning:false,source:'official-api',traffic:'all'};
}
