import {createHash,createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
const digest=s=>createHash('sha256').update(s).digest('hex').slice(0,36);
const check=(ok,message='Unavailable or access denied')=>{
 if(!ok)throw Object.assign(Error(message),{safe:true});
};
function id(value){
 check(typeof value==='string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(value));
 return value;
}
function delivery(value){
 check(typeof value==='string'&&value.length<=1500&&/^https:\/\/[^\s]+$/i.test(value),'Enter an HTTPS delivery link');
 check(URL.canParse(value),'Invalid delivery URL');
 const u=new URL(value);
 check(!u.username&&!u.password&&u.protocol==='https:');
 return u.href;
}
const ledger='market_records';
const types={storefronts:'public_storefronts',products:'public_products',service_provider_drafts:'public_service_providers'};
export async function market(db,user,b,env,now=Date.now()){
 const me=id(user.$id);
 check(user.status===true);
 const sellerMode=user.prefs?.solvahubMode==='merchant';
 const sellers=(env.MARKET_SELLERS||'').split(',').map(x=>x.trim());
 const admin=!!env.MARKET_ADMIN_EMAIL&&user.emailVerification===true&&
  user.email?.toLowerCase()===env.MARKET_ADMIN_EMAIL.toLowerCase();
 const {action,table}=b;
 const read=async key=>{
  const row=await db.get(ledger,key);
  return row&&{...JSON.parse(row.payload),buyer:row.buyer,seller:row.seller,key:row.$id,date:row.$createdAt};
 };
 const add=(key,topic,seller,buyer,payload)=>db.add(ledger,key,{topic,seller,buyer,payload:JSON.stringify(payload)});
 const applicationKey=uid=>digest('seller-application:'+id(uid));
 const allowed=async uid=>{
  const record=await read(applicationKey(uid));
  return record?record.state==='approved':sellers.includes(uid);
 };
 if(action==='access'||action==='apply'){
  const key=applicationKey(me);
  let entry=await read(key);
  if(action==='apply'){
   check(sellerMode&&user.emailVerification===true,'Sign in with a verified email and switch to Merchant mode.');
   check(!entry&&!sellers.includes(me),'An application already exists.');
   check(typeof b.name==='string'&&b.name.trim()&&b.name.length<=150,'Enter a business or professional name.');
   await add(key,'application',me,'',{name:b.name.trim(),email:user.email,state:'pending'});
   entry=await read(key);
  }
  return {admin,state:entry?.state||(sellers.includes(me)?'approved':'unregistered')};
 }
 if(action==='applications'){
  check(admin);
  const rows=await db.list({topic:'application'},b.cursor&&id(b.cursor));
  return {items:rows.map(r=>{
   const {name,email,state}=JSON.parse(r.payload);
   return {name,email,state,uid:r.seller,date:r.$createdAt};
  }),cursor:rows.length===25?rows.at(-1).$id:null};
 }
 if(action==='review'){
  check(admin&&me!==b.uid&&['approved','declined','suspended'].includes(b.state));
  const key=applicationKey(b.uid),entry=await read(key);
  check(entry&&entry.seller===b.uid&&entry.state===b.previous,'Refresh the application before reviewing.');
  const {name,email}=entry;
  await db.save(ledger,key,{payload:JSON.stringify({name,email,state:b.state,reviewer:me,reviewed:new Date(now).toISOString()})});
  return {state:b.state};
 }
 const binding=(t,k)=>digest('owner:'+t+':'+id(k));
 async function draft(t,k){
  const r=await db.get(t,id(k));
  check(r?.$permissions?.length===3&&['read','update','delete'].every(p=>r.$permissions.includes(p+'("user:'+me+'")')));
  return r;
 }
 async function publicRow(t,k){
  const row=await db.get(types[t],id(k)),pin=await read(binding(t,k));
  check(row&&pin&&(await allowed(pin.seller))&&row.$updatedAt===pin.version,'Listing unavailable. Ask the owner to republish.');
  if(t==='service_provider_drafts'){
   const source=await db.get(t,k);
   check(source?.publicationConsent==='yes'&&source.$updatedAt===pin.sourceVersion,'Provider listing needs review');
  }
  return {row,pin};
 }
 if(action==='publish'||action==='withdraw'){
  check(typeof table==='string'&&Object.hasOwn(types,table));
  const key=b.id,lock=binding(table,key),old=await read(lock);
  if(action==='withdraw'){
   check(old?.seller===me);
   await db.remove(types[table],key);
   return {message:'Listing withdrawn'};
  }
  check(sellerMode&&(await allowed(me)),'Request seller approval in SolvaBusiness first.');
  const r=await draft(table,key);
  if(!old){
   check(!await db.get(types[table],key),'Existing listing requires admin review');
   await add(lock,'owner',me,'',{});
  }else check(old.seller===me);
  let data,link;
  if(table==='service_provider_drafts'){
   const {businessName,trade,area,description,phone,contactEmail,pricingNote}=r;
   check(r.publicationConsent==='yes'&&businessName?.trim()&&trade&&area&&description?.trim()&&(phone||contactEmail),'Save consent and a business contact first');
   check(!phone||(/^\+?[\d ()-]+$/.test(phone)&&/^\d{7,15}$/.test(phone.replace(/\D/g,''))));
   check(!contactEmail||/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(contactEmail));
   data={businessName,trade,area,description,phone,contactEmail,pricingNote};
  }else{
   const {name,description,slug,theme,kind,currency,priceMinor,storefrontId}=r;
   check(name?.trim());
   if(table==='storefronts'){
    await draft('merchants',r.merchantId);
    check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&['navy','gold','light'].includes(theme));
    data={name,description,slug,theme};
   }else{
    const store=await draft('storefronts',storefrontId);
    await draft('merchants',store.merchantId);
    check((await publicRow('storefronts',storefrontId)).pin.seller===me);
    check(['physical','service','digital'].includes(kind)&&['USD','XCD'].includes(currency)&&Number.isSafeInteger(priceMinor)&&priceMinor>0&&priceMinor<=100000000,'Choose a positive price and a physical, service or digital product');
    if(kind==='digital')link=delivery(b.link);
    data={name,description,kind,currency,priceMinor,storefrontId};
   }
  }
  const published=await db.save(types[table],key,data);
  await db.save(ledger,lock,{payload:JSON.stringify({version:published.$updatedAt,sourceVersion:r.$updatedAt,link})});
  return {message:'Published. Refresh the marketplace or directory to view.'};
 }
 if(action==='start'){
  check(['products','service_provider_drafts'].includes(table));
  const {row,pin}=await publicRow(table,b.id);
  check(pin.seller!==me,'Use a separate customer account');
  let details={name:row.businessName,kind:'inquiry'};
  if(table==='products'){
   const {name,kind,currency,priceMinor,storefrontId}=row;
   const store=await publicRow('storefronts',storefrontId);
   check(store.pin.seller===pin.seller&&priceMinor===b.priceMinor&&currency===b.currency&&name===b.name,'Listing changed. Refresh before ordering.');
   details={name,kind,currency,priceMinor,store:store.row.name,method:'cash'};
   if(kind==='digital')details.link=delivery(pin.link);
  }
  check(typeof b.note==='string'&&b.note.trim()&&b.note.length<=600,'Enter a message of up to 600 characters');
  const key=digest('order:'+me+':'+id(b.requestId));
  await add(key,'order',pin.seller,me,{...details,listing:b.id,note:b.note.trim()});
  return {message:'Sent. Open the conversation to see replies.'};
 }
 if(action==='inbox'){
  const field=b.sales?'seller':'buyer';
  const rows=await db.list({topic:'order',[field]:me},b.cursor&&id(b.cursor));
  return {items:rows.map(r=>{
   const {name,kind,store,currency,priceMinor}=JSON.parse(r.payload);
   return {name,kind,store,currency,priceMinor,key:r.$id,date:r.$createdAt};
  }),cursor:rows.length===25?rows.at(-1).$id:null};
 }
 const key=id(b.id),raw=await db.get(ledger,key);
 check(raw?.topic==='order'&&[raw.seller,raw.buyer].includes(me));
 const o=JSON.parse(raw.payload),selling=raw.seller===me;
 const paidKey=digest('decision:'+key),grantKey=digest('grant:'+key);
 const decision=await read(paidKey),grant=await read(grantKey);
 const digital=o.kind==='digital',paid=decision?.state==='paid';
 if(action==='thread'){
  const rows=await db.list({topic:key},b.cursor&&id(b.cursor));
  const {name,kind,store,currency,priceMinor,note}=o;
  return {name,kind,store,currency,priceMinor,note,selling,state:grant?'unlocked':decision?.state||'pending',
   date:raw.$createdAt,paidAt:paid?decision.date:null,
   messages:rows.map(r=>({...JSON.parse(r.payload),date:r.$createdAt})).reverse(),
   cursor:rows.length===25?rows.at(-1).$id:null,
   link:grant&&!selling?delivery(o.link):undefined};
 }
 if(action==='message'){
  check(typeof b.text==='string'&&b.text.trim()&&b.text.length<=600,'Enter 1–600 characters');
  await add(randomUUID(),key,raw.seller,raw.buyer,{selling,text:b.text.trim()});
  return {};
 }
 check(o.method==='cash');
 if(action==='cancel'||action==='confirm'){
  check(!decision,'Refresh this order first');
  if(action==='confirm')check(selling&&sellerMode&&(await allowed(me))&&b.received===true);
  await add(paidKey,'decision',raw.seller,raw.buyer,{state:action==='cancel'?'cancelled':'paid'});
  return {};
 }
 check(paid&&digital&&!grant&&env.MARKET_SECRET?.length>=32);
 // A recoverable, order-specific code rotates at each 24-hour anniversary of payment.
 const epoch=Math.floor((now-Date.parse(decision.date))/86400000);
 check(Number.isSafeInteger(epoch)&&epoch>=0);
 const code=createHmac('sha256',env.MARKET_SECRET).update(JSON.stringify([key,raw.buyer,decision.date,epoch])).digest('hex').slice(0,20).toUpperCase();
 if(action==='code'){
  check(selling&&sellerMode);
  return {code:code.match(/.{4}/g).join('-'),expires:Date.parse(decision.date)+(epoch+1)*86400000};
 }
 check(action==='redeem'&&!selling);
 const input=String(b.code||'').replace(/[-\s]/g,'').toUpperCase();
 check(/^[A-F0-9]{20}$/.test(input)&&timingSafeEqual(Buffer.from(code),Buffer.from(input)),'Incorrect or expired code. Ask the seller for the current code.');
 await add(grantKey,'grant',raw.seller,me,{});
 return {};
}

export default async ({req,res,error})=>{
 const env=process.env,headers=req.headers;
 const jwt=headers['x-appwrite-user-jwt'],key=headers['x-appwrite-key'];
 if(req.method!=='POST'||!jwt||!key||!(env.MARKET_SECRET?.length>=32))return res.json({error:'Sign in or contact support'},403);
 async function api(path,method='GET',body){
  const r=await fetch(env.APPWRITE_FUNCTION_API_ENDPOINT.replace(/\/$/,'')+path,{method,
   headers:{'X-Appwrite-Project':env.APPWRITE_FUNCTION_PROJECT_ID,'Content-Type':'application/json',
    ...(path==='/account'?{'X-Appwrite-JWT':jwt}:{'X-Appwrite-Key':key})},
   body:body&&JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Object.assign(Error(),{status:r.status});
  return r.status===204?null:r.json();
 }
 const path=t=>'/tablesdb/solvahub/tables/'+t+'/rows';
 const db={
  async get(t,k){try{return await api(path(t)+'/'+id(k))}catch(e){if(e.status!==404)throw e;return null}},
  add:(t,k,data)=>api(path(t),'POST',{rowId:id(k),data,permissions:[]}),
  async save(t,k,data){return await this.get(t,k)?api(path(t)+'/'+id(k),'PATCH',{data}):this.add(t,k,data)},
  remove:(t,k)=>api(path(t)+'/'+id(k),'DELETE'),
  async list(filters,cursor){
   const q=new URLSearchParams();
   for(const [attribute,v] of Object.entries(filters))q.append('queries[]',JSON.stringify({method:'equal',attribute,values:[v]}));
   q.append('queries[]',JSON.stringify({method:'orderDesc',attribute:'$createdAt'}));
   q.append('queries[]',JSON.stringify({method:'limit',values:[25]}));
   if(cursor)q.append('queries[]',JSON.stringify({method:'cursorAfter',values:[cursor]}));
   return (await api(path(ledger)+'?'+q)).rows;
  }
 };
 try{return res.json(await market(db,await api('/account'),req.bodyJson||{},env))}
 catch(e){
  if(!e.safe)error('Market request failed '+(e.status||500));
  return res.json({error:e.safe?e.message:e.status===409?'Already recorded or slug in use. Refresh before retrying.':'Operation not confirmed. Refresh and check before retrying.'},e.safe?400:e.status===409?409:503);
 }
};
