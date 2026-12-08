// Conservative validation for the daily midnight-Pacific closes observed
// in our Meta test. A different provider convention must be reviewed,
// never silently reclassified as an exact organic observation.
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const format=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export function validateMetaDailyCloses(observations,start,end){
 if(!date(start)||!date(end)||start>=end||!Array.isArray(observations))throw Error('META_PERIOD');
 const days=new Set();
 for(const row of observations){
  const t=typeof row?.endTime==='string'?Date.parse(row.endTime):NaN;
  if(!Number.isFinite(t)||t%1000!==0)throw Error('META_PERIOD');
  const p=Object.fromEntries(format.formatToParts(new Date(t)).map(x=>[x.type,x.value]));
  const day=p.year+'-'+p.month+'-'+p.day;
  if(p.hour!=='00'||p.minute!=='00'||p.second!=='00'||day<=start||day>end||days.has(day))throw Error('META_PERIOD');
  days.add(day);
 }
 return true;
}
