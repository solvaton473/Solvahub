// Exercises the deployed business logic locally. No production endpoint or customer data.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {setup,product,link,file} from './fixture.mjs';
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {performance} from 'node:perf_hooks';

const source=setup();
await source.publish('storefronts','s');
await source.publish('products','p',{link});
const server=createServer(async(req,res)=>{
 try{
  let body='';for await(const chunk of req)body+=chunk;
  const {who,action,data}=JSON.parse(body);
  res.end(JSON.stringify(await source.call(who,action,data)));
 }catch{res.writeHead(400);res.end('{}')}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const timings=[],orders=[];
async function request(who,action,data){
 const begin=performance.now();
 const res=await fetch('http://127.0.0.1:'+server.address().port,{method:'POST',body:JSON.stringify({who,action,data})});
 const value=await res.json();assert.equal(res.status,200,action);
 timings.push(performance.now()-begin);return value;
}
try{
 const begin=performance.now();
 await Promise.all(Array.from({length:32},async(_,j)=>{
  for(let round=0;round<8;round++){
   const buyer='customer'+j+'-'+round;
   await request(buyer,'start',{table:'products',id:'p',...product,requestId:'test',note:'QA'});
   const o={id:(await request(buyer,'inbox',{})).items[0].key};
   await request(buyer,'message',{...o,text:'Collect in person'});
   await request('owner','confirm',{...o,received:true});
   // Advance a synthetic clock to avoid disabling the real seller's code-view limit.
   const {code}=await source.call('owner','code',o,Date.parse('2026-04-01T00:00Z')+Math.floor((j+round*32)/12)*600000);
   await request(buyer,'redeem',{...o,code});
   assert.equal((await request(buyer,'download',{...o,index:0})).data,file.toString('base64'));
   orders.push({buyer,o});
  }
 }));
 const elapsed=performance.now()-begin;
 timings.sort((a,b)=>a-b);
 const pct=p=>Number(timings[Math.floor(timings.length*p)].toFixed(1));
 assert.equal(new Set(orders.map(x=>x.o.id)).size,256);
 console.log(JSON.stringify({concurrency:32,orders:orders.length,requests:timings.length,errors:0,seconds:+(elapsed/1000).toFixed(2),p50ms:pct(.5),p95ms:pct(.95),p99ms:pct(.99)}));
}finally{server.closeAllConnections();server.close()}
const [kept,returned]=orders;
for(const step of ['requested','returned','received'])
 await source.call(step==='returned'?'owner':returned.buyer,'refund',{...returned.o,step,confirmed:true});
const key=randomBytes(32),iv=randomBytes(12);
const cipher=createCipheriv('aes-256-gcm',key,iv);
const packed=Buffer.concat([cipher.update(JSON.stringify([...source.map])),cipher.final()]);
const tag=cipher.getAuthTag();
function restore(bytes){
 const decipher=createDecipheriv('aes-256-gcm',key,iv);decipher.setAuthTag(tag);
 return new Map(JSON.parse(Buffer.concat([decipher.update(bytes),decipher.final()]).toString()));
}
const originalSize=source.map.size;
source.map.clear();
const target=setup();target.map.clear();
for(const [k,v] of restore(packed))target.map.set(k,v);
assert.equal(target.map.size,originalSize);
const download=({buyer,o})=>target.call(buyer,'download',{...o,index:0});
assert.equal((await download(kept)).data,file.toString('base64'));
await assert.rejects(download(returned));
await assert.rejects(download({...kept,buyer:'outsider'}));
packed[10]^=1;assert.throws(()=>restore(packed));
console.log('Restore OK, '+originalSize+' synthetic rows. Refunded, unrelated and tampered access denied.');
