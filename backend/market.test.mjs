import {market} from './market/index.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const env={MARKET_SECRET:'x'.repeat(48),MARKET_SELLERS:'owner,second'};
const start=Date.parse('2026-04-01T00:00Z');
const link='https://courses.example/book.pdf';
const product={name:'Book',currency:'XCD',priceMinor:2500};
function setup(){
 const map=new Map();
 const db={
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
 const publish=(table,id,opts)=>call('owner','publish',{table,id,...opts});
 const order=async(kind='digital')=>{
  db.save('products','p',{kind});
  await publish('storefronts','s');
  await publish('products','p',{link});
  await call('buyer','start',{table:'products',id:'p',...product,note:'Meet tomorrow',requestId:'one'});
  return {id:(await call('buyer','inbox')).items[0].key};
 };
 return {db,call,order,publish,permissions};
}
test('approval, parent ownership, store publication and private delivery',async()=>{
 const {db,call,publish,permissions}=setup();
 await assert.rejects(call('buyer','publish',{table:'storefronts',id:'s'}));
 await assert.rejects(publish('products','p',{link}));
 db.save('merchants','m',{$permissions:permissions('second')});
 await assert.rejects(publish('storefronts','s'));
 db.save('merchants','m',{$permissions:permissions('owner')});
 await publish('storefronts','s');
 await assert.rejects(publish('products','p',{link:'javascript:evil()'}));
 await publish('products','p',{link});
 assert(!JSON.stringify(db.get('public_products','p')).includes(link));
 await assert.rejects(call('buyer','start',{table:'products',id:'p',...product,priceMinor:1,note:'Hi',requestId:'two'}));
 await call('owner','withdraw',{table:'products',id:'p'});
 assert.equal(db.get('public_products','p'),undefined);
});
test('cash confirmation, code rotation, buyer binding, single redemption and repeat access',async()=>{
 const {call,order}=setup(),o=await order();
 const confirm=who=>call(who,'confirm',{...o,received:true});
 for(const who of ['buyer','second'])await assert.rejects(confirm(who));
 await assert.rejects(call('owner','code',o));
 await assert.rejects(call('buyer','redeem',o));
 await confirm('owner');
 await assert.rejects(confirm('owner'));
 await assert.rejects(call('buyer','code',o));
 assert.equal((await call('buyer','thread',o)).link,undefined);
 const {code,expires}=await call('owner','code',o);
 const redeem=(who,code,time)=>call(who,'redeem',{...o,code},time);
 await assert.rejects(redeem('second',code));
 await assert.rejects(redeem('buyer','wrong'));
 await assert.rejects(redeem('buyer',code,expires));
 const next=await call('owner','code',o,expires);
 assert.notEqual(next.code,code);
 const results=await Promise.allSettled([1,2].map(()=>redeem('buyer',next.code,expires)));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 await assert.rejects(redeem('buyer',next.code,expires));
 assert.equal((await call('buyer','thread',o)).link,link);
 assert.equal((await call('owner','thread',o)).link,undefined);
 await assert.rejects(call('second','thread',o));
});
test('physical receipts never issue codes and duplicate requests cannot recreate orders',async()=>{
 const {call,order}=setup(),o=await order('physical');
 await assert.rejects(call('buyer','start',{table:'products',id:'p',...product,note:'Hi',requestId:'one'}));
 await call('owner','confirm',{...o,received:true});
 assert.equal((await call('buyer','thread',o)).state,'paid');
 await assert.rejects(call('owner','code',o));
});
test('cancellation and payment cannot both succeed',async()=>{
 const {call,order}=setup(),o=await order();
 const result=await Promise.allSettled([call('buyer','cancel',o),call('owner','confirm',{...o,received:true})]);
 assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
});
test('consent, private service conversations and withdrawal',async()=>{
 const {call,db,publish}=setup(),table='service_provider_drafts',id='svc';
 db.save(table,id,{publicationConsent:'no'});
 await assert.rejects(publish(table,id));
 db.save(table,id,{publicationConsent:'yes'});
 await publish(table,id);
 const start={table,id,note:'Available tomorrow?',requestId:'two'};
 await call('buyer','start',start);
 const o={id:(await call('owner','inbox',{sales:true})).items[0].key};
 await call('owner','message',{...o,text:'Yes'});
 assert.equal((await call('buyer','thread',o)).messages[0].text,'Yes');
 await assert.rejects(call('second','message',{...o,text:'No'}));
 assert.deepEqual((await call('second','inbox',{sales:true})).items,[]);
 await assert.rejects(call('owner','confirm',{...o,received:true}));
 await call('owner','withdraw',{table,id});
 await assert.rejects(call('buyer','start',{...start,requestId:'three'}));
});
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('marketplace UI drives one cash sale from request to unlocked purchase',async()=>{
 const {call,publish}=setup();
 await publish('storefronts','s');
 await publish('products','p',{link});
 let who='buyer',root;
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.isConnected=true}
  append(...kids){this.children.push(...kids)}
  querySelectorAll(){return this.children}
  setAttribute(k,v){this[k]=v}
  remove(){this.isConnected=false}
  addEventListener(){}
  all(){return [this,...this.children.flatMap(c=>c.all())]}
 }
 const auth={getDisplayName:()=>who,market:({action,...data})=>call(who,action,data)};
 const window={SolvaAuth:auth,modal(){root=new Element('panel')},addEventListener(){}};
 const document={createElement:tag=>new Element(tag),getElementById:k=>k==='market-panel'?root:new Element(k)};
 vm.runInNewContext(readFileSync(new URL('../market.js',import.meta.url),'utf8'),{window,document,SolvaAuth:auth,crypto,URL,confirm:()=>true,alert:assert.fail});
 const find=f=>{const n=root.all().find(f);assert(n,root.all().map(e=>e.textContent).join(' '));return n};
 const click=label=>find(n=>n.textContent===label).onclick();
 const ui=window.SolvaMarket;
 ui.start('products',{$id:'p',...product});
 find(n=>n.tag==='textarea').value='Pickup today';
 await click('Request cash order');
 await click('View');
 assert(!root.all().some(n=>n.textContent==='Confirm cash received'));
 who='owner';await ui.inbox(true);await click('View');
 await click('Confirm cash received');await click('Show access code');
 const code=find(n=>n.textContent?.includes('Valid until')).textContent.split(' ')[0];
 who='buyer';await ui.inbox();await click('View');
 find(n=>n.tag==='input').value=code;
 await click('Unlock purchase');
 assert.equal(find(n=>n.tag==='a').href,link);
});
test('only verified administrator can approve and suspend seller applications',async()=>{
 const {db,call,permissions}=setup();
 const owner={status:true,email:'admin@example.com',emailVerification:true,$id:'admin'};
 const candidate={status:true,email:'candidate@example.com',emailVerification:true,$id:'candidate',prefs:{solvahubMode:'merchant'}};
 const run=(u,b)=>market(db,u,b,{...env,MARKET_ADMIN_EMAIL:owner.email});
 const apply={action:'apply',name:'QA store'};
 await assert.rejects(run({...candidate,emailVerification:false},apply));
 assert.equal((await run(candidate,apply)).state,'pending');
 await assert.rejects(run(candidate,apply));
 const list={action:'applications'};
 await assert.rejects(run(candidate,list));
 await assert.rejects(run({...owner,emailVerification:false},list));
 const request=(await run(owner,list)).items[0];
 assert.equal(request.uid,candidate.$id);
 const review={action:'review',uid:request.uid,previous:'pending',state:'approved'};
 await assert.rejects(run(candidate,review));
 await assert.rejects(run({...owner,emailVerification:false},review));
 await run(owner,review);
 assert.equal((await run(candidate,{action:'access'})).state,'approved');
 await assert.rejects(run(owner,review));
 db.save('merchants','m',{$permissions:permissions('candidate')});
 db.save('storefronts','s',{$permissions:permissions('candidate')});
 const publish={action:'publish',table:'storefronts',id:'s'};
 await run(candidate,publish);
 await run(owner,{...review,previous:'approved',state:'suspended'});
 await assert.rejects(run(candidate,publish));
 await assert.rejects(call('buyer','applications'));
});
