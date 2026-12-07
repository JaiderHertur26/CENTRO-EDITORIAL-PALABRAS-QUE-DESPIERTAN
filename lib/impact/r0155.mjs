// R002: read-only bridge to the canonical six-field Studio R0155 envelope.
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
const fields={title:160,reference:100,day:200,script:5000};
export function parseR0155(raw,expectedDate){
  if(typeof raw!=='string'||raw.length>16000)throw Error('R0155_SIZE');
  const x=JSON.parse(raw.replace(/^\uFEFF/,''));
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).sort().join(',')!=='date,day,reference,script,source,title')throw Error('R0155_FIELDS');
  if(x.source!=='MENSAJES LECTURAS HOY'||x.date!==expectedDate||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date)throw Error('R0155_DATE_OR_SOURCE');
  for(const [k,max] of Object.entries(fields))if(typeof x[k]!=='string'||!x[k].trim()||x[k].length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x[k]))throw Error('R0155_FIELD_'+k.toUpperCase());
  if(!x.day.includes(x.date.slice(0,4)))throw Error('R0155_LITURGICAL_YEAR');
  const canonical={source:x.source,date:x.date,title:x.title,reference:x.reference,day:x.day,script:x.script};
  return {canonical,scriptHash:hash(x.script),deliveryHash:hash(JSON.stringify(canonical))};
}
export function inspectMedia(probe,sha256){
  const v=probe?.streams?.filter(s=>s.codec_type==='video')??[];
  const a=probe?.streams?.filter(s=>s.codec_type==='audio')??[];
  const duration=Number(probe?.format?.duration);
  const ok=probe?.streams?.length===2&&v.length===1&&a.length===1&&v[0].codec_name==='h264'&&v[0].width===1080&&v[0].height===1920&&v[0].avg_frame_rate==='30/1'&&a[0].codec_name==='aac'&&Number.isFinite(duration)&&Math.abs(duration-60)<0.05&&/^[a-f0-9]{64}$/.test(sha256??'');
  return {formatValid:ok,videoSha256:sha256,durationSeconds:Number.isFinite(duration)?duration:null,aspectRatio:v[0]?.width===1080&&v[0]?.height===1920?'9:16':null};
}
export function preflight(delivery,media){
  // A valid delivery and a valid MP4 do not prove the two correspond, nor prove final approval.
  return {status:media.formatValid?'awaiting_verified_binding_and_approval':'blocked_media_format',date:delivery.canonical.date,
    deliveryHash:delivery.deliveryHash,scriptHash:delivery.scriptHash,...media,
    approvalVerified:false,mediaBindingVerified:false,automaticPublication:false,automaticSpend:false};
}
