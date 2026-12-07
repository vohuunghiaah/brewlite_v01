import { get } from 'node:https';
import { readFileSync } from 'node:fs';

const base=new URL(process.env.RELEASE_ORIGIN);
if (base.protocol!=='https:' || base.username || base.password || base.pathname!=='/' || base.search || base.hash)
  throw Error('RELEASE_ORIGIN must be an HTTPS origin');
const ca=process.env.RELEASE_CA ? readFileSync(process.env.RELEASE_CA) : undefined;
const probe=path=>new Promise((resolve,reject)=>{
  const request=get(new URL(path,base),{ca,signal:AbortSignal.timeout(8000),family:4},response=>{
    let body='';
    response.setEncoding('utf8');
    response.on('data',chunk=>{ if(body.length<200000) body+=chunk; });
    response.on('error',reject);
    response.on('end',()=>{
      const ok=response.statusCode===200 && (path==='/' ? body.includes('BrewLite')
        : path==='/api/products' ? body.trimStart().startsWith('[')
        : /"database"\s*:\s*"up"/.test(body) && /"status"\s*:\s*"ok"/.test(body));
      resolve({path,status:response.statusCode,ok});
    });
  });
  request.on('error',reject);
});
const checks=await Promise.all(['/','/health','/api/health','/api/products'].map(async path=>{
  const start=performance.now();
  try {return {...await probe(path),ms:Math.round(performance.now()-start)};}
  catch {return {path,ok:false,status:0,ms:Math.round(performance.now()-start)};}
}));
const ok=checks.every(c=>c.ok);
console.log(JSON.stringify({time:new Date().toISOString(),level:ok?'info':'error',event:'release_probe',checks}));
if(!ok) {
  console.error('::error::BrewLite v01 readiness failed. Check TLS, web, API and PostgreSQL before releasing.');
  process.exitCode=1;
}
