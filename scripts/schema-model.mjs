import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Client} from 'pg';
import {getEffectiveDbConfig,assertSafeEnvironment} from './env-safety.mjs';

const domains={
  accounts:['Tài khoản',['users','account_role_history','admin_profile_changes','password_reset_requests','recovery_request_limits']],
  menu:['Thực đơn',['products','product_categories','menu_options','catalog_seed_map','catalog_changes','recipe_versions','recipe_items']],
  inventory:['Kho',['ingredients','ingredient_changes','ingredient_lots','ingredient_movements','suppliers','supplier_changes','order_ingredient_reservations','order_lot_allocations']],
  checkout:['Giỏ và checkout',['carts','cart_items','cart_imports','checkout_sessions','order_checkout_keys','order_cart_lines']],
  orders:['Đơn hàng',['orders','order_items','order_status_history','store_order_actions','customer_order_cancellations','admin_order_cancellations','order_expiry_notices']],
  payments:['Thanh toán',['payments','payment_status_history','payment_provider_events','store_refunds','mock_gateway_transactions','mock_gateway_refunds']],
  benefits:['Ưu đãi và vận hành',['promotions','loyalty_wallets','loyalty_entries','loyalty_rates','migrations']],
};
const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
const db=new Client({host:cfg.host,port:Number(cfg.port),database:cfg.effectiveDbName,user:cfg.user,password:cfg.password});
const directory=fileURLToPath(new URL('../docs/architecture/database/',import.meta.url));
const sort=(a,b)=>a<b ? -1 : a>b ? 1 : 0;
const quote=s=>JSON.stringify(s);
const pathFor=name=>directory+'/'+name;
async function output(name,body) {
  if(process.argv.includes('--check')) assert.equal((await readFile(pathFor(name),'utf8')).replaceAll('\r\n','\n'),body,'Schema documentation drift: '+name);
  else await writeFile(pathFor(name),body);
}
await db.connect();
try {
  assertSafeEnvironment(process.env,(await db.query('SELECT current_database() db')).rows[0].db);
  const query=async q=>(await db.query(q)).rows;
  const columns=await query(`SELECT c.relname AS t,a.attname AS col,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull AS required
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid
    WHERE n.nspname='public' AND c.relkind IN ('r','v') AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname COLLATE "C",a.attnum`);
  const keys=await query(`SELECT c.relname AS t,k.conname AS name,k.contype AS kind,pg_get_constraintdef(k.oid) AS definition,
    target.relname AS target FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    LEFT JOIN pg_class target ON target.oid=k.confrelid WHERE n.nspname='public' AND k.contype IN ('p','u','f','c')
    ORDER BY c.relname COLLATE "C",k.conname COLLATE "C"`);
  const indexes=await query(`SELECT tablename AS t,indexname,indexdef FROM pg_indexes WHERE schemaname='public'
    ORDER BY tablename COLLATE "C",indexname COLLATE "C"`);
  const tables=(await query("SELECT tablename AS name FROM pg_tables WHERE schemaname='public'")).map(r=>r.name).sort(sort);
  const views=(await query("SELECT viewname AS name FROM pg_views WHERE schemaname='public'")).map(r=>r.name).sort(sort);
  assert.deepEqual(Object.values(domains).flatMap(([,names])=>names).sort(sort),tables,'Assign each physical table to a domain.');
  const foreign=keys.filter(k=>k.kind==='f');
  const versions=await query('SELECT name FROM migrations ORDER BY id');
  const summary=['# Từ điển dữ liệu PostgreSQL','',versions.length+' migration · '+tables.length+' bảng · '+views.length+' view · '+foreign.length+' khóa ngoại.','',
    'Các cột, ràng buộc và chỉ mục dưới đây được trích từ PostgreSQL sau khi chạy migration. [Sơ đồ đầy đủ](erd.svg) · [Quy tắc nghiệp vụ](MODEL.md).',''];
  if (!process.argv.includes('--check')) await mkdir(directory,{recursive:true});
  for(const [key,[title,names]] of Object.entries(domains)) {
    summary.push('## '+title,'','[Sơ đồ quan hệ của nhóm]('+key+'.svg)','');
    for(const name of names){
      summary.push('### '+name,'','| Cột | Kiểu dữ liệu | Bắt buộc |','|---|---|---|');
      for(const c of columns.filter(c=>c.t===name)) summary.push('| '+c.col+' | '+c.type+' | '+(c.required?'Có':'')+' |');
      summary.push('','Ràng buộc và chỉ mục','', '```sql');
      for(const k of keys.filter(k=>k.t===name)) summary.push(k.name+' '+k.definition);
      for(const i of indexes.filter(i=>i.t===name && !keys.some(k=>k.t===name && k.name===i.indexname))) summary.push(i.indexdef);
      summary.push('```','');
    }
  }
  summary.push('## View','');
  for(const v of views) summary.push('- **'+v+'** · '+columns.filter(c=>c.t===v).map(c=>c.col).join(', '));
  await output('DICTIONARY.md',summary.join('\n')+'\n');
  for(const [key,[title,names]] of [['erd',['BrewLite',tables]],...Object.entries(domains)]) {
    const fk=foreign.filter(k=>names.includes(k.t));
    const nodes=[...new Set([...names,...fk.map(k=>k.target)])].sort(sort);
    const g=['digraph brew {',' graph [rankdir=LR, bgcolor="white", pad=0.3, nodesep=0.25, ranksep=0.85, label='+quote(title)+', labelloc=t, fontsize=20, fontname="Arial"];',
      ' node [shape=box,style="rounded,filled",color="#7b6a59",fontname="Arial",fontsize=11];',
      ' edge [color="#887f78",fontname="Arial",fontsize=9,arrowsize=0.65];'];
    for(const node of nodes) {
      const pk=keys.find(k=>k.kind==='p' && k.t===node)?.definition.replace('PRIMARY KEY ','PK ')||'';
      g.push(' '+quote(node)+' [fillcolor="'+(names.includes(node)?'#fff4df':'#eaeaea')+'", label='+quote(node+'\n'+pk)+'];');
    }
    for(const k of fk){
      const col=k.definition.match(/^FOREIGN KEY \(([^)]+)\)/)?.[1]?.replaceAll('"','') ?? '';
      g.push(' '+quote(k.t)+' -> '+quote(k.target)+' [label='+quote(col)+'];');
    }
    g.push('}');await output(key+'.dot',g.join('\n')+'\n');
  }
  console.log('Schema verified:',tables.length,'tables,',views.length,'views,',foreign.length,'foreign keys,',versions.length,'migrations.');
} finally {await db.end();}
