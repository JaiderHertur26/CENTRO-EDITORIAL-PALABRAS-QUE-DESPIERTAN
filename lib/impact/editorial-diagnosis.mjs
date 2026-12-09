// Descriptive editorial advice only. Does not infer causality or alter approved content.
import {normalizeMetaPageReport} from './meta-report-display.mjs';
const count=n=>Number.isSafeInteger(n)&&n>=0;
const unavailable=(platform)=>({platform,confirmed:false,detail:'Sin datos numéricos confirmados.',action:'Verificar la conexión y volver a consultar. No interpretar la ausencia como cero.'});
export function editorialImpactDiagnosis({youtube,facebook,instagram}={},now=Date.now()){
 const results=[];
 const y=youtube;
 if(y?.level==='channel'&&y.period==='calendar_day'&&y.eligibleForVideoLearning===false&&Array.isArray(y.rows)&&y.rows.length&&y.rows.every(r=>typeof r.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&Number.isFinite(Date.parse(r.date))&&count(r.views)&&count(r.estimatedMinutesWatched))&&new Set(y.rows.map(r=>r.date)).size===y.rows.length){
  const views=y.rows.reduce((n,r)=>n+r.views,0),minutes=y.rows.reduce((n,r)=>n+r.estimatedMinutesWatched,0);
  results.push({platform:'youtube',confirmed:true,detail:views+' visualizaciones y '+minutes+' minutos estimados en '+y.rows.length+' días informados del canal.',action:views<100?'La muestra aún es pequeña. Mantener la publicación diaria y reunir más datos por reflexión antes de modificar duración o ritmo.':'Consultar cada reflexión y comparar retención en períodos equivalentes antes de probar un cambio de ritmo.'});
 }else results.push(unavailable('youtube'));
 try{
  const f=normalizeMetaPageReport(facebook),m=f.reports.find(x=>x.metric==='page_media_view');
  const closed=(m?.observations??[]).filter(o=>o.value!==null&&Date.parse(o.endTime)<=now);
  if(!closed.length)throw Error('NO_CLOSED');
  const recent=closed.slice(-7),latest=recent.at(-1),previous=recent.at(-2);
  const delta=previous?latest.value-previous.value:null;
  results.push({platform:'facebook',confirmed:true,detail:latest.value+' visualizaciones en el último cierre disponible ('+latest.endTime.slice(0,10)+' UTC).'+(delta===null?'': ' Cambio frente al cierre anterior: '+(delta>0?'+':'')+delta+'.'),action:delta!==null&&delta>0?'Revisar qué publicaciones coincidieron con el aumento y comprobar si se repite; no atribuirlo a una pieza sin estadísticas individuales.':'Mantener el horario habitual y contrastar el rendimiento de los reels individuales antes de cambiar la programación.'});
 }catch{results.push(unavailable('facebook'));}
 const i=instagram,metric=(key)=>{const m=i?.metrics?.[key];return m?.status==='available'&&count(m.value)?m.value:null;};
 const views=metric('views'),reach=metric('reach'),shares=metric('shares'),saved=metric('saved');
 if(i?.platform==='instagram'&&i.level==='video'&&i.source==='official-api'&&i.period==='lifetime'&&i.traffic==='all'&&i.eligibleForVideoLearning===false&&i.status==='reported'&&/^\d{5,30}$/.test(i.mediaId??'')&&Number.isFinite(Date.parse(i.publishedAt))&&[views,reach,shares,saved].some(x=>x!==null)){
  const detail=[['visualizaciones',views],['alcance',reach],['compartidos',shares],['guardados',saved]].filter(([,v])=>v!==null).map(([k,v])=>v+' '+k).join(' · ');
  const action=views!==null&&views>=100&&shares!==null?'Probar en una próxima pieza aprobada una invitación natural a compartir, conservando el guion y la identidad editorial. Comparar compartidos por visualización en reels de la misma antigüedad.':'Esperar una ventana de observación comparable antes de valorar cambios; registrar compartidos y guardados del reel.';
  results.push({platform:'instagram',confirmed:true,detail,action});
 }else results.push(unavailable('instagram'));
 return {results,confirmed:results.filter(x=>x.confirmed).length,learning:'Aprendizaje orgánico pendiente de una cohorte de mediciones comparables por video. Las observaciones anteriores no demuestran causalidad.',automaticPublication:false,automaticSpend:false};
}
