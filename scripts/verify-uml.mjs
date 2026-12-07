// Run from the repository root. No database, credentials or network required.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n','\n');
const files = root => readdirSync(root, { withFileTypes: true }).flatMap(entry => {
  const path = join(root, entry.name);
  return entry.isDirectory() ? files(path) : [path];
});
const endpoints = new Set();
for (const file of files('apps/api/src').filter(f => f.endsWith('.controller.ts'))) {
  for (const section of read(file).split('@Controller(').slice(1)) {
    const prefix = section.match(/^'([^']+)'/)?.[1] ?? '';
    for (const [,method,path] of section.matchAll(/@(Get|Post|Patch|Delete|Put)\((?:'([^']*)')?\)/g))
      endpoints.add(method.toUpperCase() + ' /' + [prefix,path].filter(Boolean).join('/'));
  }
}
const root = 'docs/uml';
const diagrams = files(root).filter(f => f.endsWith('.puml'));
for (const [dir,count] of Object.entries({activities:17,sequences:6,states:3,classes:8,architecture:6})) {
  assert.equal(diagrams.filter(f => dirname(f) === join(root,dir)).length,count,dir);
}
const index = read(join(root,'README.md'));
const backlog = read('docs/product/PRODUCT_BACKLOG.md');
const ids = new Map();
let references = 0;
for (const file of files(join(root,'use-cases')).filter(f => f.endsWith('.md'))) {
  for (const spec of read(file).split(/^## /m).slice(1)) {
    const [id,name] = spec.split('\n')[0].split(' · ');
    assert.ok(name && !ids.has(id), file + ' ' + id);
    ids.set(id,name);
    for (const field of ['Tác nhân chính','Hỗ trợ','Kích hoạt','Điều kiện trước','Kết quả','Luồng chính','Thay thế','Ngoại lệ','Quy tắc','Yêu cầu','API','Kiểm thử']) {
      const line = spec.split('\n').find(row => row.startsWith('| ' + field + ' | '));
      assert.ok(line?.split('|')[2].trim(), id + ' ' + field);
    }
    const requirements = spec.split('\n').find(row => row.startsWith('| Yêu cầu |')).split('|')[2].trim();
    for (const req of requirements.split(', ')) assert.ok(backlog.includes('| '+req+' |'),req);
    const routes = [...spec.matchAll(/\x60([A-Z]+ \/\S+?)\x60/g)];
    assert.ok(routes.length,id);
    for (const [,route] of routes) assert.ok(endpoints.has(route), id + ' ' + route);
    const tests = [...spec.matchAll(/\]\(([^)]+\.(?:mjs|ts))\)/g)];
    assert.ok(tests.length, id);
    for (const [,path] of tests) assert.ok(existsSync(resolve(dirname(file),path)),path);
    references += tests.length;
    assert.ok(read(file.replace(/\.md$/,'.puml')).includes(id+'\\n'+name+'" as '+id), id);
  }
}
assert.equal(ids.size,45);
assert.equal(diagrams.filter(f => dirname(f) === join(root,'use-cases')).length,12);
for (const path of diagrams) {
  const source = read(path), svg = read(path.replace(/\.puml$/,'.svg'));
  assert.ok(index.includes(path.slice(root.length+1).replaceAll('\\','/')),path);
  const title = source.match(/^title (.+)$/m)?.[1];
  assert.ok(title && svg.replace(/&#(\d+);/g, (_,n) => String.fromCodePoint(Number(n))).includes(title),path);
  assert.match(source,/^@startuml[\s\S]*@enduml\s*$/);
  assert.match(svg,/<svg\b[\s\S]*<\/svg>\s*$/);
  assert.doesNotMatch(svg,/Syntax Error|An error has occured|<script\b|<foreignObject\b/i);
  for (const [,id,name] of source.matchAll(/usecase "([A-Z]\d+)\\n([^"]+)"/g))
    assert.equal(ids.get(id),name,path);
}
console.log('Verified',ids.size,'use cases,',references,'test links and',diagrams.length,'PlantUML/SVG pairs.');
