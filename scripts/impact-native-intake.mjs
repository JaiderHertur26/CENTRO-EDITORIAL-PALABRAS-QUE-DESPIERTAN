// Offline intake: reads two explicitly selected files; writes no persistent or public data.
import {readFile,lstat} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {normalizeExport} from '../lib/impact/native-export.mjs';
async function input(p,max){
 if(!isAbsolute(p??''))throw Error('ABSOLUTE_PATH_REQUIRED');
 const st=await lstat(p);if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>max)throw Error('FILE_INVALID');
 const b=await readFile(p);if(b.length>max||b.length!==st.size)throw Error('FILE_CHANGED');
 return b;
}
try{
 if(process.argv.length!==4)throw Error('ARGS: manifest original-export');
 const [manifest,original]=process.argv.slice(2);
 const bytes=await input(original,20*1024*1024);
 const payload=JSON.parse((await input(manifest,1024*1024)).toString('utf8').replace(/^\uFEFF/,''));
 const r=normalizeExport(payload,bytes);
 console.log(JSON.stringify({status:r.status,platform:r.platform,rowCount:r.rows.length,missingCount:r.rows.filter(x=>x.value===null).length,eligibleForLearning:r.eligibleForLearning,automaticPublication:false,automaticSpend:false}));
}catch(e){console.error('INTAKE_FAILED',e instanceof Error&&/^[A-Z0-9_: -]+$/.test(e.message)?e.message:'INVALID_INPUT');process.exitCode=1}
