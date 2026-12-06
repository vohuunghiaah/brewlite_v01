// Generate an offline route and input contract. Never start the app, load secrets or connect to a database.
const ts=require('typescript');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../src');
const output=path.resolve(__dirname,'../../../docs/api/openapi.json');
const constants=new Map(), classes=new Map(), enums=new Map(), paths={}, schemas={};
function walk(dir) {
  for (const name of fs.readdirSync(dir).sort()) {
    const file=path.join(dir,name);
    if (fs.statSync(file).isDirectory()) {walk(file); continue;}
    if (!name.endsWith('.ts') || name.endsWith('.spec.ts')) continue;
    const src=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
    for (const node of src.statements) {
      if(ts.isVariableStatement(node)) for(const decl of node.declarationList.declarations) {
        const value=decl.initializer;
        if(value) constants.set(decl.name.getText(), ts.isAsExpression(value)?value.expression:value);
      }
      if (ts.isClassDeclaration(node) && node.name) classes.set(node.name.text,node);
      if (ts.isEnumDeclaration(node)) enums.set(node.name.text,node.members.map(m=>m.initializer?.text??m.name.text));
    }
  }
}
walk(root);
function decorators(node) {
  return (ts.getDecorators(node)??[]).map(d=>d.expression).filter(ts.isCallExpression)
    .map(x=>({key:x.expression.getText(),args:x.arguments.map(a=>a.text??a.getText())}));
}
function model(name) {
  if(schemas[name]) return schemas[name];
  const node=classes.get(name);
  assert.ok(node,'Unknown input type '+name);
  const result=schemas[name]={type:'object',additionalProperties:false,properties:{}};
  const required=new Set();
  for (const h of node.heritageClauses??[]) for(const base of h.types) {
    const parent=model(base.expression.getText());
    Object.assign(result.properties,parent.properties);
    for (const field of parent.required??[]) required.add(field);
  }
  for (const p of node.members.filter(ts.isPropertyDeclaration)) {
    const d=decorators(p), key=p.name.getText();
    const get=k=>d.find(x=>x.key===k);
    const type=p.type?.getText()??'string';
    const schema=shape(type);
    if (get('IsInt')) schema.type='integer';
    if (get('IsUUID')) schema.format='uuid';
    if (get('IsEmail')) schema.format='email';
    if (get('IsPositive')) schema.exclusiveMinimum=0;
    for (const [dec,k] of Object.entries({Min:'minimum',Max:'maximum',MinLength:'minLength',MaxLength:'maxLength',ArrayMinSize:'minItems',ArrayMaxSize:'maxItems'})) {
      const n=Number(get(dec)?.args[0]?.replaceAll('_',''));
      if(Number.isFinite(n)) schema[k]=n;
    }
    if (get('IsNotEmpty') && schema.type==='string') schema.minLength??=1;
    const allowed=get('IsIn')?.args[0];
    if (allowed) {
      const list=constants.get(allowed)?.getText()??allowed;
      const values=[...list.matchAll(/'([^']+)'/g)].map(m=>m[1]);
      const keys=list.match(/Object\.keys\((\w+)\)/)?.[1];
      if(keys) values.push(...constants.get(keys).properties.map(p=>p.name.getText()));
      if(values.length) {schema.type='string';schema.enum=values;}
    }
    const pattern=get('Matches')?.args[0];
    const regex=constants.get(pattern)?.getText()??pattern;
    if(regex?.startsWith('/') && regex.endsWith('/')) schema.pattern=regex.slice(1,-1);
    if (/password|token/i.test(key)) schema.writeOnly=true;
    result.properties[key]=schema;
    if(!p.questionToken && !get('IsOptional') && !p.initializer) required.add(key);
    else required.delete(key);
  }
  if(required.size) result.required=[...required];
  return result;
}
function shape(type) {
  const t=type.replace(/\s*\|\s*(?:undefined|null)/g,'').trim();
  if(t.endsWith('[]')) return {type:'array',items:shape(t.slice(0,-2))};
  if(classes.has(t)) {model(t); return {$ref:'#/components/schemas/'+t};}
  if(enums.has(t)) return {type:'string',enum:enums.get(t)};
  if(t.startsWith("'")) return {type:'string',enum:[...t.matchAll(/'([^']+)'/g)].map(m=>m[1])};
  if (['string','number','boolean'].includes(t)) return {type:t};
  return {};
}
const methods=['Get','Post','Put','Patch','Delete'];
for(const [name,node] of classes) {
  const top=decorators(node), prefix=top.find(d=>d.key==='Controller');
  if(!prefix) continue;
  for(const method of node.members.filter(ts.isMethodDeclaration)) {
    const local=decorators(method), route=local.find(d=>methods.includes(d.key));
    if(!route) continue;
    const url='/'+[prefix.args[0],route.args[0]].filter(Boolean).join('/').replace(/:(\w+)/g,'{$1}');
    const verb=route.key.toLowerCase();
    const guards=[...top,...local].filter(d=>d.key==='UseGuards').flatMap(d=>d.args);
    const code=local.find(d=>d.key==='HttpCode')?.args[0]??(verb==='post'?'201':'200');
    const success=code==='HttpStatus.OK'?'200':code;
    assert.match(success,/^2\d\d$/);
    const operation={operationId:name+'_'+method.name.getText(),tags:[name.replace(/Controller$/,'')],
      security:guards.includes('CatalogAdminGuard')?[{legacyKey:[]}]:guards.includes('JwtAuthGuard')?[{bearer:[]}]:[],
      'x-guards':guards,parameters:[],responses:{[success]:{description:'Thành công'},default:{description:'Lỗi xác thực, dữ liệu, trạng thái hoặc dịch vụ'}}};
    if(guards.includes('CatalogAdminGuard')) {operation.deprecated=true;operation.description='Tuyến kế thừa bị tắt trên staging. Dùng /catalog với quyền quản trị.';}
    if(url==='/payments') operation.description='Idempotency-Key bắt buộc qua tiêu đề hoặc trường idempotencyKey trong dữ liệu gửi.';
    if(url==='/payments/webhooks/sandbox') operation.description='Chữ ký HMAC-SHA256 trên timestamp, dấu chấm và thân gốc. Cửa sổ 300 giây.';
    for (const p of method.parameters) for(const d of decorators(p)) {
      const type=p.type?.getText()??'string';
      if(d.key==='Body') operation.requestBody={required:true,content:{'application/json':{schema:shape(type)}}};
      const location={Param:'path',Query:'query',Headers:'header'}[d.key];
      if (!location) continue;
      if(location==='query' && !d.args.length) {
        const query=model(type);
        for(const [key,schema] of Object.entries(query.properties))
          operation.parameters.push({name:key,in:location,required:query.required?.includes(key)??false,schema});
      } else operation.parameters.push({name:d.args[0],in:location,required:location==='path'||(location==='header'&&url!=='/payments'),
        schema:type==='number'?{type:'integer'}:shape(type)});
    }
    if(['/auth/login','/auth/register','/auth/reset-password','/orders'].includes(url) && verb==='post') operation.responses[429]={description:'Vượt hạn mức yêu cầu',headers:{'Retry-After':{schema:{type:'integer'}}}};
    if(url==='/health') operation.responses[503]={description:'Không kết nối được PostgreSQL'};
    const entry=paths[url]??={};
    assert.ok(!entry[verb],url);
    entry[verb]=operation;
  }
}
const doc={openapi:'3.1.0',info:{title:'BrewLite v01',version:'1.0.0-rc.1',
  description:'Tuyến và dữ liệu đầu vào được trích từ NestJS. Xem hướng dẫn API để biết điều kiện nghiệp vụ và các phản hồi.'},
  servers:[{url:'http://localhost:23001'},{url:'/api'}],paths,
  components:{securitySchemes:{bearer:{type:'http',scheme:'bearer',bearerFormat:'JWT'},legacyKey:{type:'apiKey',in:'header',name:'x-catalog-admin-key'}},schemas}};
const operations=Object.values(paths).flatMap(p=>Object.values(p));
assert.equal(operations.length,78);
assert.equal(new Set(operations.map(op=>op.operationId)).size,operations.length);
const result=JSON.stringify(doc,null,2)+'\n';
if(process.argv.includes('--check')) assert.ok(fs.readFileSync(output,'utf8').replaceAll('\r\n','\n')===result,'Regenerate docs/api/openapi.json');
else {fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,result);}
console.log(operations.length,'operations,',Object.keys(schemas).length,'input schemas');
