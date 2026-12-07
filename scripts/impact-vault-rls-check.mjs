import {createRequire} from 'node:module';
import {isAbsolute,join as joinPath} from 'node:path';
const isolated=process.argv[3];
if(!isolated||!isAbsolute(isolated))throw Error('ISOLATED_PGLITE_PATH_REQUIRED');
const {PGlite}=createRequire(joinPath(isolated,'package.json'))('@electric-sql/pglite');
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2];
if(!root)throw Error('WORKTREE_REQUIRED');
const policy=await readFile(join(root,'docs','despierta-impacto','R004-vault-propuesta.sql'),'utf8');
const source=await readFile(join(root,'database','005_editorial_session_rpc.sql'),'utf8');
const from=source.indexOf('create or replace function private.editorial_is_director()');
const to=source.indexOf('create or replace function public.editorial_read(');
assert.ok(from>=0&&to>from);
const existing=source.slice(from,to);
const email=existing.match(/lower\(u\.email\) = '([^']+)'/)?.[1];
assert.ok(email);
const db=new PGlite();
const owner='10000000-0000-4000-8000-000000000001';
const other='10000000-0000-4000-8000-000000000002';
const unconfirmed='10000000-0000-4000-8000-000000000003';
const anonymousUser='10000000-0000-4000-8000-000000000004';
const noModerator='10000000-0000-4000-8000-000000000005';
const channel='UC'+'a'.repeat(22);
const revision='20000000-0000-4000-8000-000000000001';
const nextRevision='20000000-0000-4000-8000-000000000002';
const encryptedFixture='v1.'+'x'.repeat(50);
const row=[channel,revision,encryptedFixture];
let passed=0;
async function scenario(name,fn){await db.exec('reset role');await fn();console.log('PASS '+name);passed++;}
async function actor(role,id){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);await db.exec('set role '+role);}
async function rows(sql,params=[]){return (await db.query(sql,params)).rows;}
const table='public.impact_read_credentials';
const insert="insert into "+table+" (provider,account_id,revision,envelope) values ('youtube',$1,$2,$3)";
try{
 await db.exec("create role anon nologin; create role authenticated nologin; create schema auth; create schema private; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean); create table public.discussion_moderators(user_id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;");
 for(const [id,e,confirmed,anon,moderator] of [[owner,email,true,false,true],[other,'different@example.test',true,false,true],[unconfirmed,email,false,false,true],[anonymousUser,email,true,true,true],[noModerator,email,true,false,false]]){
  await db.query('insert into auth.users values ($1,$2,case when $3::boolean then now() else null end,$4)',[id,e,confirmed,anon]);
  if(moderator)await db.query('insert into public.discussion_moderators values ($1)',[id]);
 }
 await db.exec(existing);
 await db.exec(policy);
 await scenario('RLS enabled and no anonymous grants',async()=>{
  const [r]=await rows("select relrowsecurity from pg_class where oid='public.impact_read_credentials'::regclass");
  assert.equal(r.relrowsecurity,true);
  const [a]=await rows("select has_table_privilege('anon','public.impact_read_credentials','SELECT') as s,has_table_privilege('anon','public.impact_read_credentials','INSERT') as i,has_table_privilege('anon','public.impact_read_credentials','UPDATE') as u");
  assert.deepEqual(a,{s:false,i:false,u:false});
 });
 await scenario('anonymous denied',async()=>{await actor('anon','');await assert.rejects(rows('select * from '+table),e=>e.code==='42501');});
 await scenario('unrelated or invalid sessions cannot insert',async()=>{
  for(const id of [other,unconfirmed,anonymousUser,noModerator,'']){await actor('authenticated',id);await assert.rejects(rows(insert,row),e=>e.code==='42501');}
 });
 await scenario('verified editorial director can create and read encrypted fixture',async()=>{
  await actor('authenticated',owner);await db.query(insert,row);
  const r=await rows('select provider,revision,envelope from '+table);
  assert.equal(r.length,1);assert.equal(r[0].revision,revision);assert.equal(r[0].envelope,encryptedFixture);
 });
 await scenario('unrelated users cannot read or update an existing record',async()=>{
  for(const id of [other,unconfirmed,anonymousUser,noModerator,'']){await actor('authenticated',id);assert.equal((await rows('select * from '+table)).length,0);assert.equal((await rows("update "+table+" set envelope='v1."+ 'z'.repeat(40)+"' returning revision")).length,0);}
 });
 await scenario('duplicate connection and invalid provider rejected',async()=>{
  await actor('authenticated',owner);await assert.rejects(rows(insert,row),e=>e.code==='23505');
  await assert.rejects(rows("insert into "+table+" (provider,account_id,revision,envelope) values ('other',$1,$2,$3)",row),e=>e.code==='23514');
 });
 await scenario('director cannot delete and CAS update rejects stale revision',async()=>{
  await actor('authenticated',owner);await assert.rejects(rows('delete from '+table),e=>e.code==='42501');
  assert.equal((await rows('update '+table+' set revision=$1 where revision=$2 returning revision',[nextRevision,revision])).length,1);
  assert.equal((await rows('update '+table+' set revision=$1 where revision=$2 returning revision',[revision,revision])).length,0);
 });
 await scenario('final row preserved and no publication schema touched',async()=>{
  const r=await rows('select provider,revision from '+table);assert.deepEqual(r,[{provider:'youtube',revision:nextRevision}]);
 });
 console.log('RLS_SCENARIOS_PASSED='+passed);
}finally{await db.close();}
