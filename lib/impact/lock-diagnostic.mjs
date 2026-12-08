// Only provider and creation time are exposed; never a lock identifier.
export function summarizeLocks(response,now=Date.now()){
 const unavailable={verified:false,youtube:{state:'unknown'},meta:{state:'unknown'}};
 if(!Number.isSafeInteger(now)||!response||response.error||!Array.isArray(response.data)||response.data.length>2)return unavailable;
 const result={verified:true,youtube:{state:'clear'},meta:{state:'clear'}},seen=new Set();
 for(const row of response.data){
  if(!row||!['youtube','meta'].includes(row.provider)||seen.has(row.provider)||typeof row.created_at!=='string')return unavailable;
  const t=Date.parse(row.created_at);
  if(!Number.isFinite(t)||t>now+60000)return unavailable;
  seen.add(row.provider);
  result[row.provider]={state:'blocked',createdAt:new Date(t).toISOString()};
 }
 return result;
}
