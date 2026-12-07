// Explicit local paths only. Read-only, no tokens or network.
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {lstat,readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {isAbsolute} from 'node:path';
import {parseR0155,inspectMedia,preflight} from '../lib/impact/r0155.mjs';
const exec=promisify(execFile);
const [date,json,mp4,ffprobe]=process.argv.slice(2);
const file=async p=>{
  if(!isAbsolute(p))throw Error('ABSOLUTE_PATH_REQUIRED');
  const s=await lstat(p);
  if(!s.isFile()||s.isSymbolicLink())throw Error('REGULAR_FILE_REQUIRED');
  return s;
};
try{
  if(process.argv.length!==6||!json?.toLowerCase().endsWith('.json')||!mp4?.toLowerCase().endsWith('.mp4'))throw Error('ARGS: date jsonPath mp4Path ffprobePath');
  const j=await file(json),m=await file(mp4);await file(ffprobe);
  if(j.size>64000||m.size>512*1024*1024||m.size===0)throw Error('FILE_SIZE');
  const delivery=parseR0155(await readFile(json,'utf8'),date);
  const hash=createHash('sha256');for await(const chunk of createReadStream(mp4))hash.update(chunk);
  const {stdout}=await exec(ffprobe,['-v','error','-protocol_whitelist','file,pipe','-show_streams','-show_format','-of','json','-i',mp4],{timeout:30000,maxBuffer:1024*1024,windowsHide:true});
  const j2=await file(json),m2=await file(mp4);
  if(j.size!==j2.size||j.mtimeMs!==j2.mtimeMs||m.size!==m2.size||m.mtimeMs!==m2.mtimeMs)throw Error('INPUT_CHANGED');
  const result=preflight(delivery,inspectMedia(JSON.parse(stdout),hash.digest('hex')));
  console.log(JSON.stringify(result));if(!result.formatValid)process.exitCode=2;
}catch(e){console.error('PREFLIGHT_FAILED',e instanceof Error&&/^[A-Z0-9_: ]+$/.test(e.message)?e.message:'INVALID_INPUT_OR_PROBE');process.exitCode=1}
