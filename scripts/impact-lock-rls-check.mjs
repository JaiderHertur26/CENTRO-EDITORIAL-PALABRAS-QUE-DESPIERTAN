import {createRequire} from 'node:module';
import {join,isAbsolute} from 'node:path';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [root,isolated]=process.argv.slice(2);
if(!root||!isolated||!isAbsolute(isolated))throw Error('ISOLATED_PGLITE_REQUIRED');
const {PGlite}=createRequire(join(isolated,'package.json'))('@electric-sql/pglite');
const source=await readFile(join(root,'database','005_editorial_session_rpc.sql'),'utf8');
const from=source.indexOf('create or replace function private.editorial_is_director()'),to=source.indexOf('create or replace function public.editorial_read(');
assert.ok(from>=0&&to>from);
const existing=source.slice(from,to),email=existing.match(/lower\(u\.email\) = '([^']+)'/)?.[1];assert.ok(email);
const db=new PGlite(),table='public.impact_operation_locks';
const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',a='20000000-0000-4000-8000-000000000001',b='20000000-0000-4000-8000-000000000002';
const insert='insert into '+table+'(provider,lock_id) values($1,$2)';
async function actor(role,id){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role);}
async function rows(q,p=[]){return (await db.query(q,p)).rows;}
let passed=0;const pass=s=>{passed++;console.log('PASS '+s);};
try{
 await db.exec("create role anon nologin; create role authenticated nologin; create schema auth; create schema private; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean); create table public.discussion_moderators(user_id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;");
 for(const [id,e] of [[owner,email],[other,'other@example.test']]){await db.query('insert into auth.users values ($1,$2,now(),false)',[id,e]);await db.query('insert into public.discussion_moderators values ($1)',[id]);}
 await db.exec(existing);await db.exec(await readFile(join(root,'docs','despierta-impacto','R004-lock-propuesta.sql'),'utf8'));
 await actor('anon','');await assert.rejects(rows('select * from '+table),e=>e.code==='42501');pass('anon denied');
 await actor('authenticated',other);await assert.rejects(rows(insert,['youtube',a]),e=>e.code==='42501');pass('outsider denied');
 await actor('authenticated',owner);await rows(insert,['youtube',a]);await assert.rejects(rows(insert,['youtube',b]),e=>e.code==='23505');await rows(insert,['meta',b]);pass('unique provider lock and separate provider');
 await actor('authenticated',other);assert.equal((await rows('select * from '+table)).length,0);assert.equal((await rows('delete from '+table+' returning provider')).length,0);pass('outsider cannot clear lock');
 await actor('authenticated',owner);await assert.rejects(rows('update '+table+' set lock_id=$1',[a]),e=>e.code==='42501');assert.equal((await rows('delete from '+table+' where provider=$1 and lock_id=$2 returning provider',['youtube',b])).length,0);assert.equal((await rows('delete from '+table+' where provider=$1 and lock_id=$2 returning provider',['youtube',a])).length,1);assert.deepEqual(await rows('select provider from '+table),[{provider:'meta'}]);pass('release requires matching lock and leaves other provider intact');
 console.log('LOCK_RLS_SCENARIOS_PASSED='+passed);
}finally{await db.close();}
