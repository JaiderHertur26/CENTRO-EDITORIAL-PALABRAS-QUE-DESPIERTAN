import {validateMetaDailyCloses} from './meta-period.mjs';
// R004, read-only transport. Credentials must come from an independently authorized server flow.
import {parseMetaMetric} from './measurement.mjs';
import {parseFacebookPageDaily} from './connection-health.mjs';
const SCOPES=['instagram_basic','instagram_manage_insights','pages_show_list','pages_read_engagement','read_insights'];
const id=v=>typeof v==='string'&&/^\d{5,30}$/.test(v);
const token=v=>typeof v==='string'&&v.length>=20&&v.length<=8192&&!/\s/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function createMetaReadClient(config,userToken,fetcher=fetch){
 if(!id(config?.pageId)||!id(config?.instagramId)||typeof config?.username!=='string'||!(/^[A-Za-z0-9_.]{1,30}$/.test(config.username))||!token(userToken))throw Error('META_CONFIG');
 const {pageId,instagramId,username}=config;
 async function get(path,params,access){
  const u=new URL('https://graph.facebook.com/v26.0/'+path);
  u.search=new URLSearchParams(params).toString();
  const r=await fetcher(u.href,{method:'GET',headers:{Authorization:'Bearer '+access},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('META_HTTP_'+r.status);
  const b=await r.json();if(!b||b.error)throw Error('META_RESPONSE');
  return b;
 }
 async function verified(){
  const permissions=await get('me/permissions',{limit:'100'},userToken);
  if(!Array.isArray(permissions.data)||permissions.paging?.next)throw Error('META_PERMISSION_SCHEMA');
  const granted=new Set(permissions.data.filter(x=>x?.status==='granted').map(x=>x.permission));
  // Disallow publishing or other unreviewed privileges in this dedicated integration.
  if(SCOPES.some(s=>!granted.has(s))||[...granted].some(s=>!SCOPES.includes(s)&&s!=='public_profile'))throw Error('META_SCOPE_MISMATCH');
  const p=await get(pageId,{fields:'id,instagram_business_account{id,username},access_token'},userToken);
  if(p.id!==pageId||p.instagram_business_account?.id!==instagramId||p.instagram_business_account?.username!==username||!token(p.access_token))throw Error('META_ASSET_MISMATCH');
  const page=await get('me',{fields:'id'},p.access_token);
  if(page.id!==pageId)throw Error('META_PAGE_TOKEN_MISMATCH');
  return p.access_token;
 }
 async function sampleMetric(path,metric,access,parse){
  return parse(await get(path,{metric},access));
 }
 return Object.freeze({
  async verifyAssets(){await verified();return {pageId,instagramId,username,verified:true};},
  async facebookPage(startDate,endDate){
   if(!day(startDate)||!day(endDate)||startDate>=endDate||Date.parse(endDate)-Date.parse(startDate)>31*86400000)throw Error('META_DATE_RANGE');
   const access=await verified(),reports=[];
   for(const metric of ['page_media_view','page_total_media_view_unique']){
    try{
     const b=await get(pageId+'/insights',{metric,period:'day',since:startDate,until:endDate},access);
     const parsed=parseFacebookPageDaily(metric,b);
     if(parsed.status==='invalid')throw Error('META_REPORT_INVALID');
     validateMetaDailyCloses(parsed.observations,startDate,endDate);
     reports.push(parsed);
    }catch(e){
     const msg=e instanceof Error?e.message:'';
     const reason=/^META_(HTTP_[1-5][0-9]{2}|RESPONSE|REPORT_INVALID|PERIOD)$/.test(msg)?msg:'META_QUERY_UNAVAILABLE';
     reports.push({platform:'facebook',level:'page',metric,period:'day',traffic:'all',eligibleForVideoLearning:false,status:'query_failed',reason,observations:[]});
    }
   }
   return {level:'page',platform:'facebook',source:'official-api',eligibleForVideoLearning:false,requestedStart:startDate,requestedEnd:endDate,reports};
  },
  async instagramReel(mediaId){
   if(!id(mediaId))throw Error('META_MEDIA_ID');
   await verified();
   const media=await get(instagramId+'/media',{fields:'id,media_product_type,timestamp',limit:'100'},userToken);
   const rows=Array.isArray(media.data)?media.data.filter(x=>x?.id===mediaId):[];
   if(rows.length!==1||rows[0].media_product_type!=='REELS')throw Error('META_REEL_UNVERIFIED');
   const metrics={};
   for(const m of ['views','reach','shares','saved'])metrics[m]=await sampleMetric(mediaId+'/insights',m,userToken,b=>parseMetaMetric('instagram',m,b));
   return {level:'video',platform:'instagram',mediaId,source:'official-api',period:'lifetime',traffic:'all',eligibleForVideoLearning:false,metrics};
  },
  async recentInstagramReels(){
   await verified();
   const media=await get(instagramId+'/media',{fields:'id,media_product_type,timestamp',limit:'25'},userToken);
   if(!Array.isArray(media.data))throw Error('META_REEL_SCHEMA');
   const now=Date.now(),seen=new Set();
   const rows=media.data.filter(x=>x?.media_product_type==='REELS'&&id(x.id)&&typeof x.timestamp==='string'&&Number.isFinite(Date.parse(x.timestamp))&&Date.parse(x.timestamp)<=now&&now-Date.parse(x.timestamp)<=8*86400000).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp)).filter(x=>{if(seen.has(x.id))return false;seen.add(x.id);return true;}).slice(0,7);
   const result=[];
   // Bounded parallel requests: four metrics per reel, two reels at a time.
   for(let j=0;j<rows.length;j+=2){
    const batch=await Promise.all(rows.slice(j,j+2).map(async reel=>{
     const metrics=Object.fromEntries(await Promise.all(['views','reach','shares','saved'].map(async m=>{
      try{return [m,await sampleMetric(reel.id+'/insights',m,userToken,b=>parseMetaMetric('instagram',m,b))];}
      catch{return [m,{status:'unavailable',value:null}];}
     })));
     return {platform:'instagram',level:'video',source:'official-api',period:'lifetime',traffic:'all',eligibleForVideoLearning:false,status:Object.values(metrics).some(m=>m.value!==null)?'reported':'unavailable',mediaId:reel.id,publishedAt:new Date(reel.timestamp).toISOString(),metrics};
    }));
    result.push(...batch);
   }
   return result;
  },
  async latestInstagramReel(){
   await verified();
   const media=await get(instagramId+'/media',{fields:'id,media_product_type,timestamp',limit:'25'},userToken);
   if(!Array.isArray(media.data))throw Error('META_REEL_SCHEMA');
   const rows=media.data.filter(x=>x?.media_product_type==='REELS'&&id(x.id)&&typeof x.timestamp==='string'&&Number.isFinite(Date.parse(x.timestamp))).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp));
   if(!rows.length)return {platform:'instagram',level:'video',source:'official-api',period:'lifetime',traffic:'all',eligibleForVideoLearning:false,status:'no_reel',mediaId:null,publishedAt:null,metrics:{}};
   const reel=rows[0];
   const metrics=Object.fromEntries(await Promise.all(['views','reach','shares','saved'].map(async m=>{
    try{return [m,await sampleMetric(reel.id+'/insights',m,userToken,b=>parseMetaMetric('instagram',m,b))];}
    catch{return [m,{status:'unavailable',value:null}];}
   })));
   return {platform:'instagram',level:'video',source:'official-api',period:'lifetime',traffic:'all',eligibleForVideoLearning:false,status:Object.values(metrics).some(m=>m.value!==null)?'reported':'unavailable',mediaId:reel.id,publishedAt:new Date(reel.timestamp).toISOString(),metrics};
  },
  async facebookVideo(videoId){
   if(!id(videoId))throw Error('META_MEDIA_ID');
   const access=await verified();
   const videos=await get(pageId+'/videos',{fields:'id,created_time,length',limit:'100'},access);
   const rows=Array.isArray(videos.data)?videos.data.filter(x=>x?.id===videoId):[];
   if(rows.length!==1)throw Error('META_VIDEO_UNVERIFIED');
   const averageWatchSeconds=await sampleMetric(videoId+'/video_insights','total_video_avg_time_watched',access,b=>parseMetaMetric('facebook','total_video_avg_time_watched',b));
   return {level:'video',platform:'facebook',videoId,source:'official-api',period:'lifetime',traffic:'all',eligibleForVideoLearning:false,metrics:{averageWatchSeconds}};
  }
 });
}
