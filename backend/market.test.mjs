import {market} from './market/index.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {env,start,link,product,file,setup} from './fixture.mjs';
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
 assert.equal((await call('buyer','download',{...o,index:0})).data,file.toString('base64'));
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
  click(){this.clicked=true}
  remove(){this.isConnected=false}
  addEventListener(){}
  all(){return [this,...this.children.flatMap(c=>c.all())]}
 }
 const auth={getDisplayName:()=>who,market:({action,...data})=>call(who,action,data)};
 const window={SolvaAuth:auth,modal(){root=new Element('panel')},addEventListener(){}};
 const document={createElement:tag=>new Element(tag),getElementById:k=>k==='market-panel'?root:new Element(k)};
 vm.runInNewContext(readFileSync(new URL('../market.js',import.meta.url),'utf8'),{window,document,SolvaAuth:auth,crypto,URL,Blob,atob,setTimeout:fn=>fn(),confirm:()=>true,alert:assert.fail});
 const find=f=>{const n=root.all().find(f);assert(n,root.all().map(e=>e.textContent).join(' '));return n};
 const click=label=>find(n=>n.textContent===label).onclick();
 const ui=window.SolvaMarket;
 ui.start('products',{$id:'p',...product});
 find(n=>n.tag==='textarea').value='Pickup today';
 await click('Request cash order');
 await click('View');
 assert(!root.all().some(n=>n.textContent==='Confirm cash received'));
 who='owner';await ui.inbox(true);await click('View');
 await click('Confirm cash received');
 const initial=find(n=>n.textContent?.includes('Valid until')).textContent;
 await click('Show access code');
 assert.equal(find(n=>n.textContent?.includes('Valid until')).textContent,initial);
 const code=find(n=>n.textContent?.includes('Valid until')).textContent.split(' ')[0];
 who='buyer';await ui.inbox();await click('View');
 find(n=>n.tag==='input').value=code;
 await click('Unlock purchase');
 await click('Download purchase');
 assert(find(n=>n.download?.endsWith('.pdf')).clicked);
 await click('Request full refund');
 who='owner';await ui.inbox(true);await click('View');
 await click('Record cash returned');
 who='buyer';await ui.inbox();await click('View');
 await click('Confirm refund received');
 assert(!root.all().some(n=>n.textContent==='Download purchase'));
 find(n=>n.textContent?.includes('Full cash refund confirmed'));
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
test('only buyer receipt completes refund and revokes access',async()=>{
 const {order,call}=setup(),o=await order();
 const refund=(who,step)=>call(who,'refund',{...o,step,confirmed:true});
 await assert.rejects(refund('buyer','requested'));
 await call('owner','confirm',{...o,received:true});
 const download=who=>call(who,'download',{...o,index:0});
 await assert.rejects(download('buyer'));
 await call('buyer','redeem',{...o,...await call('owner','code',o)});
 await assert.rejects(download('second'));
 await assert.rejects(refund('owner','requested'));
 await refund('buyer','requested');
 await assert.rejects(refund('buyer','received'));
 await refund('owner','returned');
 await assert.rejects(refund('owner','received'));
 await refund('buyer','disputed');
 assert.equal((await download('buyer')).data,file.toString('base64'));
 await refund('buyer','received');
 await assert.rejects(download('buyer'));
 await assert.rejects(refund('buyer','received'));
 assert.equal((await call('owner','thread',o)).state,'refunded');
});
test('blocking, reports and rate limits isolate accounts',async()=>{
 const {order,call,db}=setup(),o=await order();
 await call('buyer','block',o);
 await assert.rejects(call('owner','message',{...o,text:'hi'}));
 await call('buyer','unblock',o);
 await call('buyer','report',{...o,reason:'abuse'});
 await assert.rejects(call('buyer','reports'));
 const admin=b=>market(db,{$id:'admin',status:true,email:'a@example.com',emailVerification:true},b,{...env,MARKET_ADMIN_EMAIL:'a@example.com'});
 const [{key,subject}]=(await admin({action:'reports'})).items;
 assert.equal(subject,'owner');
 await admin({action:'moderate',id:key,mode:'restrict'});
 await assert.rejects(call('owner','message',{...o,text:'hi'}));
 await admin({action:'moderate',id:key,mode:'restore'});
 for(let i=0;i<24;i++)await call('buyer','message',{...o,text:'hi'});
 await assert.rejects(call('buyer','message',{...o,text:'hi'}),/Too many/);
 await call('buyer','message',{...o,text:'hi'},start+60000);
});
test('private upload rejects skipped chunks, mismatched formats and foreign owners',async()=>{
 const {call,publish,simulateScan}=setup();
 const {asset,chunkSize}=await call('owner','upload',{id:'p',size:192*1024+5,ext:'pdf'});
 const put=(user,index,bytes)=>call(user,'put',{asset,index,data:bytes.toString('base64')});
 await publish('storefronts','s');
 await assert.rejects(publish('products','p',{asset}));
 await assert.rejects(put('owner',1,Buffer.alloc(5)));
 const data=Buffer.alloc(chunkSize);
 await assert.rejects(put('owner',0,data));
 file.copy(data);
 await assert.rejects(put('second',0,data));
 await put('owner',0,data);
 await assert.rejects(put('owner',0,data));
 await put('owner',1,Buffer.alloc(5));
 await assert.rejects(publish('products','p',{asset}),/pending/);
 await assert.rejects(call('owner','scanResult',{asset,result:'clean'}));
 simulateScan(asset);
 await publish('products','p',{asset});
});
test('quarantine requires verified administration and a valid signature for this upload',async()=>{
 const {call,db}=setup();
 const {asset}=await call('owner','upload',{id:'p',ext:'pdf',size:file.length});
 await call('owner','put',{asset,index:0,data:file.toString('base64')});
 const admin=b=>market(db,{$id:'operator',status:true,emailVerification:true,email:'qa@example.com'},b,{...env,MARKET_ADMIN_EMAIL:'qa@example.com'},start);
 const status=()=>call('owner','scanStatus',{id:'p'});
 assert.equal((await status()).result,'pending');
 await assert.rejects(call('owner','scanQueue'));
 const [queued]=(await admin({action:'scanQueue'})).items;
 assert.equal(queued.asset,asset);
 const sealed=(await admin({action:'scanPart',asset,index:0})).payload;
 assert(!sealed.includes(file.toString('base64')));
 await assert.rejects(admin({action:'scanResult',asset,time:start,result:'clean',signature:'bad'}),/signature/);
 assert.equal((await status()).result,'pending');
});

test('only the successful digital seller confirmation can include an initial code',async()=>{
 const {call,order}=setup(),o=await order(),request={...o,received:true,showCode:true};
 for(const id of ['second','buyer'])await assert.rejects(call(id,'confirm',request));
 const {code}=await call('owner','confirm',request);
 assert(code);await assert.rejects(call('owner','confirm',request));
 for(let j=0;j<12;j++)assert.equal((await call('owner','code',o)).code,code);
 await assert.rejects(call('owner','code',o),/Too many/);
 await call('buyer','redeem',{...o,code});
 await assert.rejects(call('buyer','redeem',{...o,code}));
 const p=setup(),po=await p.order('physical');
 assert.equal((await p.call('owner','confirm',{...po,received:true,showCode:true})).code,undefined);
});
