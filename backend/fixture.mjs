import {market} from './market/index.mjs';
const env={MARKET_FILES_V1:'ab'.repeat(32),MARKET_SECRET:'x'.repeat(48),MARKET_SELLERS:'owner,second'};
const start=Date.parse('2026-04-01T00:00Z');
const link='https://courses.example/book.pdf';
const file=Buffer.from('%PDF-1.4 test payload');
const product={name:'Book',currency:'XCD',priceMinor:2500};
function setup(){
 const map=new Map();
 const limits=new Map();
 const db={
  take(k,max){const n=(limits.get(k)||0)+1;limits.set(k,n);return n<=max},
  get:(t,k)=>map.get(t+'/'+k),
  add(t,k,data){if(this.get(t,k))throw Error('duplicate');return this.save(t,k,data)},
  save(t,k,data){
   const r={...this.get(t,k),...data,$id:k,$updatedAt:new Date(start).toISOString(),$createdAt:new Date(start).toISOString()};
   map.set(t+'/'+k,r);return r;
  },
  remove:(t,k)=>map.delete(t+'/'+k),
  list:filters=>[...map.values()].filter(r=>Object.entries(filters).every(([k,v])=>r[k]===v))
 };
 const call=(who,action,data={},time=start)=>market(db,{$id:who,status:true,prefs:{solvahubMode:'merchant'}},{action,...data},env,time);
 const permissions=owner=>['read','update','delete'].map(x=>x+'("user:'+owner+'")');
 const draft=(t,k,d)=>db.add(t,k,{...d,$permissions:permissions('owner')});
 draft('merchants','m',{businessName:'Books'});
 draft('storefronts','s',{name:'Shop',merchantId:'m',slug:'shop',theme:'navy'});
 draft('products','p',{storefrontId:'s',kind:'digital',...product});
 draft('service_provider_drafts','svc',{businessName:'Teacher',area:'Islandwide',trade:'Other',description:'Lessons',phone:'+14735555555',publicationConsent:'yes'});
 const simulateScan=asset=>{
  const row=[...map.values()].find(r=>r.topic==='scanwait'&&JSON.parse(r.payload).asset===asset);
  db.save('market_records',row.$id,{topic:'scanned',payload:JSON.stringify({asset,result:'clean'})});
 };
 const publish=async(table,id,opts)=>{
  if(opts?.link===link&&db.get(table,id).kind==='digital'){
   const {asset}=await call('owner','upload',{id,ext:'pdf',size:file.length});
   await call('owner','put',{asset,index:0,data:file.toString('base64')});simulateScan(asset);opts={asset};
  }
  return call('owner','publish',{table,id,...opts});
 };
 const order=async(kind='digital')=>{
  db.save('products','p',{kind});
  await publish('storefronts','s');
  await publish('products','p',{link});
  await call('buyer','start',{table:'products',id:'p',...product,note:'Meet tomorrow',requestId:'one'});
  return {id:(await call('buyer','inbox')).items[0].key};
 };
 return {db,call,order,publish,permissions,map,simulateScan};
}
export {env,start,link,product,file,setup};
