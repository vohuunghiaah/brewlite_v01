import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {dirname,resolve,relative} from 'node:path';
const pages=['README.md','docs/RELEASE_NOTES.md','docs/product/PRODUCT.md','docs/testing/ACCEPTANCE.md',
  'docs/api/README.md','docs/architecture/SECURITY.md','docs/operations/MANUAL.md','docs/operations/RELEASE.md',
  'docs/uml/README.md',...readdirSync('docs/uml/use-cases').filter(f=>f.endsWith('.md')).map(f=>'docs/uml/use-cases/'+f)];
let links=0;
for(const page of pages) {
  const text=readFileSync(page,'utf8');
  for(const [,href] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if(/^https?:/.test(href)) continue;
    const target=resolve(dirname(page),href.split('#')[0]);
    assert.ok(!relative('.',target).startsWith('..') && existsSync(target),page+' -> '+href);
    links++;
  }
}
const backlog=readFileSync('docs/product/PRODUCT_BACKLOG.md','utf8');
const matrix=readFileSync('docs/product/PRODUCT.md','utf8');
const ids=[...backlog.matchAll(/^\| ([A-Z]+-\d+) \|/gm)].map(m=>m[1]);
assert.ok(ids.length>=20);
for(const id of ids) assert.ok(matrix.includes(id),'Missing requirement '+id);
const acceptance=readFileSync('docs/testing/ACCEPTANCE.md','utf8');
assert.deepEqual([...acceptance.matchAll(/^\| (\d+) \|/gm)].map(m=>Number(m[1])),Array.from({length:28},(_,i)=>i+1));
for(const [,name] of acceptance.matchAll(/(e2e-[a-z-]+\.mjs)/g)) assert.ok(existsSync('scripts/'+name),name);
console.log('Documentation verified:',pages.length,'pages,',links,'links,',ids.length,'requirements, 28 scenarios.');
