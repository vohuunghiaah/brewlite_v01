import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const raw=readFileSync('postman/BrewLite-ASM2-Local.postman_collection.json','utf8');
const collection=JSON.parse(raw);
const env=JSON.parse(readFileSync('postman/BrewLite-Local.postman_environment.json','utf8'));
const variables=new Map(env.values.map(v=>[v.key,v]));
assert.equal(variables.size,env.values.length);
assert.equal(variables.get('baseUrl')?.value,'http://localhost:23001');
for (const variable of env.values) if(variable.key!=='baseUrl') assert.equal(variable.value,'',variable.key);
for (const [,name] of raw.matchAll(/\{\{([a-zA-Z]\w*)\}\}/g)) assert.ok(variables.has(name),name);
for (const [,key] of raw.matchAll(/pm\.environment\.get\('([^']+)'/g)) {
  assert.ok(variables.has(key) || raw.includes("pm.environment.set('"+key+"'"),key);
}
const endpoints=new Set();
function walk(dir) {
  for(const entry of readdirSync(dir,{withFileTypes:true})) {
    const file=join(dir,entry.name);
    if(entry.isDirectory()) walk(file);
    else if(file.endsWith('.controller.ts')) {
      for(const part of readFileSync(file,'utf8').split('@Controller(').slice(1)) {
        const prefix=part.match(/^'([^']+)'/)?.[1];
        for(const [,method,path] of part.matchAll(/@(Get|Post|Put|Delete|Patch)\((?:'([^']*)')?\)/g)) {
          endpoints.add(method.toUpperCase()+' /'+[prefix,path].filter(Boolean).join('/').replace(/:\w+/g,':param'));
        }
      }
    }
  }
}
walk('apps/api/src');
const covered=new Set();
let count=0;
function visit(items) {
  for(const {request,item} of items) {
    if(item) {visit(item); continue;}
    const url=request.url.raw??request.url;
    assert.ok(url.startsWith('{{baseUrl}}'),url);
    const route=request.method+' '+(url.slice('{{baseUrl}}'.length).split('?')[0]||'/').replace(/\{\{\w+\}\}/g,':param').replace(/\/\d+(?=\/|$)/g,'/:param');
    assert.ok(endpoints.has(route),'Unknown request '+route);
    covered.add(route);
    count++;
  }
}
visit(collection.item);
assert.deepEqual([...endpoints].filter(r=>!covered.has(r)),[]);
console.log('Postman verified:',count,'requests cover',endpoints.size,'HTTP routes,',variables.size,'local environment variables.');
