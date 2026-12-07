import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Client} from 'pg';
import {assertSafeEnvironment,getEffectiveDbConfig} from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.equal(cfg.effectiveDbName,'brewlite_v01_acceptance_test');
assert.ok(['localhost','127.0.0.1'].includes(cfg.host));
const container=process.env.DB_CONTAINER;
assert.ok(container);
const dbConfig={host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password};
const source=new Client({...dbConfig,database:cfg.effectiveDbName});
const targetName='brewlite_v01_restore_'+randomUUID().replaceAll('-','')+'_test';
const target=new Client({...dbConfig,database:targetName});
const scratch=await mkdtemp(path.join(tmpdir(),'brewlite-restore-'));
const quoted=name=>'"'+name.replaceAll('"','""')+'"';
async function fingerprint(client) {
  const tables=(await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;
  const result=[];
  for(const {tablename} of tables){
    const q=`SELECT count(*)::int AS count,md5(coalesce(string_agg(digest,'' ORDER BY digest),'')) AS digest
      FROM (SELECT md5(to_jsonb(t)::text) digest FROM ${quoted(tablename)} t) values_to_compare`;
    result.push({table:tablename,...(await client.query(q)).rows[0]});
  }
  const sequences=(await client.query("SELECT sequencename FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename")).rows;
  for(const {sequencename} of sequences) result.push({sequence:sequencename,...(await client.query('SELECT last_value,is_called FROM '+quoted(sequencename))).rows[0]});
  return result;
}
try {
  await source.connect();
  assertSafeEnvironment(process.env,(await source.query('SELECT current_database() name')).rows[0].name);
  const before=await fingerprint(source);
  execFileSync(process.execPath,['scripts/backup-db.mjs'],{stdio:'inherit',env:{...process.env,BACKUP_DIR:scratch}});
  const files=(await readdir(scratch)).filter(name=>name.endsWith('.sql'));assert.equal(files.length,1);
  // This name is unique to this run. An existing database would make CREATE fail.
  await source.query('CREATE DATABASE '+quoted(targetName)+' TEMPLATE template0');
  execFileSync(process.execPath,['scripts/restore-db.mjs','--container',container,'--user',cfg.user,'--db',targetName,
    '--backup-file',path.join(scratch,files[0]),'--confirm-restore-database'],{stdio:'inherit'});
  await target.connect();
  assert.equal((await target.query('SELECT current_database() name')).rows[0].name,targetName);
  assert.deepEqual(await fingerprint(target),before);
  const actual=(await target.query('SELECT count(*)::int AS orders FROM orders')).rows[0];
  assert.ok(actual.orders>0);
  const views=(await target.query("SELECT viewname FROM pg_views WHERE schemaname='public'")).rows;
  for(const {viewname} of views) await target.query('SELECT 1 FROM '+quoted(viewname)+' LIMIT 1');
  console.log('Restore verified:',before.filter(r=>r.table).length,'tables and',before.filter(r=>r.sequence).length,
    'sequences matched; queried',views.length,'views;',actual.orders,'orders survived.');
} finally {
  await target.end();await source.end();
  await rm(scratch,{recursive:true,force:true});
}
