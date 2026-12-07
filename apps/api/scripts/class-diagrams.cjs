// Extract public methods and constructor dependencies from the NestJS source.
const ts = require('typescript');
const { readFileSync, readdirSync, mkdirSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const assert = require('node:assert/strict');
const root = resolve(__dirname, '../src');
const output = resolve(__dirname, '../../../docs/uml/classes');
const titles = { auth:'Xác thực', customer:'Tài khoản', products:'Thực đơn', inventory:'Kho và công thức',
  cart:'Giỏ hàng, khuyến mãi và điểm', orders:'Đơn hàng và cửa hàng', payments:'Thanh toán' };
mkdirSync(output, { recursive:true });
for (const [dir,title] of Object.entries(titles)) {
  const lines = ['@startuml','skinparam shadowing false','skinparam classAttributeIconSize 0','hide empty members','title '+title];
  const links = new Set();
  for (const file of readdirSync(join(root,dir)).sort()) {
    if (!/\.(controller|guard|service|strategy|worker)\.ts$|^payment-provider\.ts$/.test(file)) continue;
    const src = ts.createSourceFile(file, readFileSync(join(root,dir,file),'utf8'), ts.ScriptTarget.Latest, true);
    for (const node of src.statements) {
      if (!(ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node))) continue;
      const name = node.name?.text;
      if (!name || !/Controller$|Guard$|Service$|Strategy$|Worker$|^MockPaymentGateway$|^PaymentProvider$/.test(name)) continue;
      lines.push((ts.isInterfaceDeclaration(node) ? 'interface ':'class ')+name+' {');
      for (const member of node.members) {
        if (ts.isConstructorDeclaration(member)) {
          for (const p of member.parameters) {
            const dep = p.type?.getText(src);
            if (!dep || !/^[A-Z]\w*(?:<\w+>)?$/.test(dep)) continue;
            const target = dep.replace(/^Repository<(\w+)>$/,'$1');
            links.add(name+' ..> '+target+(dep===target?'':' : Repository'));
          }
        } else if ((ts.isMethodDeclaration(member) || ts.isMethodSignature(member)) &&
          !(ts.getCombinedModifierFlags(member) & (ts.ModifierFlags.Private|ts.ModifierFlags.Protected))) {
          lines.push('  +'+member.name.getText(src)+'('+member.parameters.map(p=>p.name.getText(src)).join(', ')+')');
        }
      }
      lines.push('}');
      for (const h of node.heritageClauses ?? []) for (const t of h.types)
        if (t.expression.getText(src)==='PaymentProvider') links.add(name+' ..|> PaymentProvider');
    }
  }
  assert.ok(links.size, dir);
  const result = [...lines,...links,'@enduml',''].join('\n');
  const file = join(output,dir+'.puml');
  if (process.argv.includes('--check')) assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),result,file);
  else writeFileSync(file,result);
}
console.log('Verified class sources for',Object.keys(titles).length,'domains.');
