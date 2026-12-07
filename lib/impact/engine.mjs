// R001: motor puro, sin red, sin credenciales, sin efectos externos.
const PLATFORMS = new Set(['instagram','facebook','youtube']);
const WINDOWS = new Set([24,72,168]);
const SOURCES = new Set(['official-api','native-export']);
const nonempty = v => typeof v === 'string' && v.trim().length > 0;
const number = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const count = v => number(v) && Number.isSafeInteger(v);
const median = xs => { const a = [...xs].sort((x,y)=>x-y); const i = Math.floor(a.length/2); return a.length % 2 ? a[i] : (a[i-1]+a[i])/2; };
export function validateSnapshot(s) {
  if (!s || !PLATFORMS.has(s.platform) || !WINDOWS.has(s.windowHours) ||
      !SOURCES.has(s.source) || !['organic','all','paid'].includes(s.traffic) ||
      ![s.accountId,s.videoId,s.definition,s.viewDefinition].every(nonempty) ||
      !number(s.durationSeconds) || s.durationSeconds < 55 || s.durationSeconds > 65 ||
      !count(s.views) || !number(s.averageWatchSeconds) ||
      !Number.isFinite(Date.parse(s.publishedAt)) || !Number.isFinite(Date.parse(s.observedAt))) return false;
  const age = (Date.parse(s.observedAt)-Date.parse(s.publishedAt))/3600000;
  return Math.abs(age-s.windowHours) <= 2 && (s.shares == null || count(s.shares));
}
// Compare only the same platform, account, definition, source, time window and traffic.
const group = s => JSON.stringify([s.platform,s.accountId,s.definition,s.viewDefinition,s.source,s.windowHours,s.traffic]);
const retention = s => s.averageWatchSeconds/s.durationSeconds;
export function analyzeSnapshot(current, history = []) {
  if (!validateSnapshot(current)) return {status:'invalid',reason:'invalid_or_incomplete_snapshot'};
  if (current.traffic !== 'organic') return {status:'insufficient',reason:'organic_breakdown_unavailable'};
  if (current.views < 100) return {status:'insufficient',reason:'low_sample'};
  const peers = new Map();
  for (const h of history) {
    if (validateSnapshot(h) && group(h) === group(current) && h.videoId !== current.videoId &&
        h.views >= 100 && Math.abs(h.durationSeconds-current.durationSeconds) <= 5 &&
        Date.parse(h.observedAt) <= Date.parse(current.observedAt) &&
        (!peers.has(h.videoId) || Date.parse(h.observedAt) > Date.parse(peers.get(h.videoId).observedAt))) peers.set(h.videoId,h);
  }
  const cohort = [...peers.values()];
  if (cohort.length < 5) return {status:'insufficient',reason:'small_cohort',cohortSize:cohort.length};
  const baseline = median(cohort.map(retention));
  const actual = retention(current);
  const comparableShares = cohort.filter(h=>h.shares != null);
  const shareRate = current.shares == null ? null : current.shares/current.views;
  const shareBaseline = comparableShares.length >= 5 ? median(comparableShares.map(h=>h.shares/h.views)) : null;
  // Replay can produce a value above 100%; preserve it rather than silently clipping.
  const delta = actual-baseline;
  const signal = delta >= 0.05 ? 'above_baseline' : delta <= -0.05 ? 'below_baseline' : 'near_baseline';
  return {status:'descriptive',cohortSize:cohort.length,retention:actual,baseline,delta,signal,shareRate,shareBaseline,
    recommendation: signal === 'below_baseline' ? 'review_opening_or_pacing_one_at_a_time' :
      signal === 'above_baseline' ? 'test_repeatable_editorial_pattern' : 'continue_collecting',
    warning:'descriptive_not_causal',automaticPublication:false,automaticSpend:false};
}
export function reviewManifest(m) {
  const missing = [];
  for (const k of ['reflectionId','title','biblicalReference','liturgicalDay','approvedScript','approvalId']) {
    if (!nonempty(m?.[k])) missing.push(k);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m?.civilDate ?? '') ||
      !Number.isFinite(Date.parse(m.civilDate)) ||
      new Date(m.civilDate).toISOString().slice(0,10) !== m.civilDate) missing.push('civilDate');
  if (!/^[a-f0-9]{64}$/i.test(m?.videoSha256 ?? '')) missing.push('videoSha256');
  if (m?.editorialApproved !== true) missing.push('editorialApproved');
  if (!number(m?.durationSeconds) || m.durationSeconds < 55 || m.durationSeconds > 65) missing.push('durationSeconds');
  if (m?.aspectRatio !== '9:16') missing.push('aspectRatio');
  return {status:missing.length ? 'blocked' : 'eligible_for_draft_review',missing,
    // A manifest is not proof of approval: verify against the trusted editorial source before using it.
    requiresTrustedApprovalVerification:true,automaticPublication:false,automaticSpend:false};
}
