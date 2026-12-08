import {createRequire} from 'node:module';
import {isAbsolute,join} from 'node:path';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [root,isolated]=process.argv.slice(2);
if(!root||!isolated||!isAbsolute(isolated))throw Error('ISOLATED_PGLITE_PATH_REQUIRED');
const {PGlite}=createRequire(join(isolated,'package.json'))('@electric-sql/pglite');
const source=await readFile(join(root,'database','005_editorial_session_rpc.sql'),'utf8');
const from=source.indexOf('create or replace function private.editorial_is_director()'),to=source.indexOf('create or replace function public.editorial_read(');
assert.ok(from>=0&&to>from);
const existing=source.slice(from,to),email=existing.match(/lower\(u\.email\) = '([^']+)'/)?.[1];assert.ok(email);
const db=new PGlite(),table='public.impact_meta_read_credentials';
const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',rev='20000000-0000-4000-8000-000000000001',next='20000000-0000-4000-8000-000000000002';
const row=['meta','123456','654321',rev,'m1.'+'x'.repeat(50)],insert='insert into '+table+' (provider,account_id,instagram_id,revision,envelope) values ($1,$2,$3,$4,$5)';
let passed=0;const pass=s=>{passed++;console.log('PASS '+s)};
async function actor(role,id){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role);}
async function rows(q,p=[]){return (await db.query(q,p)).rows;}
try{
 await db.exec("create role anon nologin; create role authenticated nologin; create schema auth; create schema private; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean); create table public.discussion_moderators(user_id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;");
 for(const [id,e] of [[owner,email],[other,'other@example.test']]){await db.query('insert into auth.users values ($1,$2,now(),false)',[id,e]);await db.query('insert into public.discussion_moderators values ($1)',[id]);}
 await db.exec(existing);await db.exec(await readFile(join(root,'docs','despierta-impacto','R004-vault-propuesta.sql'),'utf8'));await db.exec(await readFile(join(root,'docs','despierta-impacto','R004-meta-vault-propuesta.sql'),'utf8'));
 await actor('anon','');await assert.rejects(rows('select * from '+table),e=>e.code==='42501');pass('anonymous denied');
 await actor('authenticated',other);await assert.rejects(rows(insert,row),e=>e.code==='42501');pass('non-editor insert denied');
 await actor('authenticated',owner);await rows(insert,row);assert.equal((await rows('select * from '+table)).length,1);pass('editor insert and read');
 await assert.rejects(rows(insert,row),e=>e.code==='23505');for(const [column,value] of [['provider','youtube'],['account_id','bad'],['instagram_id','bad'],['envelope','v1.'+'x'.repeat(50)]])await assert.rejects(rows('update '+table+' set '+column+'=$1',[value]),e=>e.code==='23514');pass('constraints');
 await actor('authenticated',other);assert.equal((await rows('select * from '+table)).length,0);assert.equal((await rows('update '+table+' set revision=$1 returning revision',[next])).length,0);pass('non-editor read and update denied');
 await actor('authenticated',owner);await assert.rejects(rows('delete from '+table),e=>e.code==='42501');assert.equal((await rows('update '+table+' set revision=$1 where revision=$2 returning revision',[next,rev])).length,1);assert.equal((await rows('update '+table+' set revision=$1 where revision=$2 returning revision',[rev,rev])).length,0);pass('delete denied and stale revision rejected');
 assert.equal((await rows('select * from public.impact_read_credentials')).length,0);pass('YouTube vault remains empty');
 console.log('META_RLS_SCENARIOS_PASSED='+passed);
}finally{await db.close();}
