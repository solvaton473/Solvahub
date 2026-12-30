import {createHash,createHmac,timingSafeEqual,randomUUID,randomBytes,createCipheriv,createDecipheriv,publicEncrypt,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
const operatorKey=readFileSync(new URL('./operator.pem',import.meta.url));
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
 const limits={start:[8,600],message:[24,60],report:[6,3600],redeem:[8,600],code:[12,60],
  upload:[5,3600],put:[160,600],download:[200,600],publish:[25,600],apply:[4,3600]};
 if(typeof action==='string'&&Object.hasOwn(limits,action)){
  const [max,seconds]=limits[action];
  const slot=digest(JSON.stringify([me,action,Math.floor(now/(seconds*1000))]));
  check(await db.take(slot,max),'Too many attempts. Wait a few minutes before trying again.');
 }
 const restricted=async uid=>(await read(digest('restriction:'+uid)))?.active===true;
 const blocked=async(uid,other)=>!!await read(digest('blocked:'+JSON.stringify([uid,other])));
 if(['apply','publish','upload','put','start','message','confirm'].includes(action))
  check(!await restricted(me),'Marketplace activity restricted. Contact SolvaHub.');
 if(action==='reports'){
  check(admin);
  const rows=await db.list({topic:'report'},b.cursor&&id(b.cursor));
  return {items:await Promise.all(rows.map(async row=>{
   const report=JSON.parse(row.payload);
   return {...report,key:row.$id,date:row.$createdAt,restricted:await restricted(report.subject)};
  })),cursor:rows.length===25?rows.at(-1).$id:null};
 }
 if(action==='moderate'){
  check(admin);
  const report=await db.get(ledger,id(b.id));
  check(report?.topic==='report'&&['restrict','restore','resolve'].includes(b.mode));
  const data=JSON.parse(report.payload);
  if(b.mode==='resolve'){
   await db.save(ledger,b.id,{payload:JSON.stringify({...data,resolved:true,reviewer:me,reviewedAt:now})});
  }else{
   check(data.subject!==me);
   await db.save(ledger,digest('restriction:'+data.subject),{topic:'restriction',seller:data.subject,buyer:'',
    payload:JSON.stringify({active:b.mode==='restrict',reviewer:me,at:now,report:b.id})});
  }
  return {};
 }
 const chunkSize=192*1024;
 const partId=(asset,index)=>digest('asset:'+id(asset)+':'+index);
 const fileKey=()=>{
  check(/^[a-f0-9]{64}$/i.test(env.MARKET_FILES_V1||''),'File service unavailable');
  return Buffer.from(env.MARKET_FILES_V1,'hex');
 };
 const reviewKey=asset=>digest('scan:'+id(asset));
 const latestKey=listing=>digest('latest:'+me+':'+id(listing));
 const clean=async asset=>(await read(reviewKey(asset)))?.result==='clean';
 const dataKey=asset=>createHmac('sha256',fileKey()).update('SolvaHub asset v1:'+id(asset)).digest();
 if(action==='scanStatus'){
  const asset=(await read(latestKey(b.id)))?.asset;
  if(!asset)return {};
  const scan=await read(reviewKey(asset));
  return {asset,result:scan?.result||'pending',ext:scan?.ext,date:scan?.date};
 }
 if(action==='scanQueue'){
  check(admin);
  const rows=await db.list({topic:'scanwait'},b.cursor&&id(b.cursor));
  return {items:rows.map(row=>({...JSON.parse(row.payload),date:row.$createdAt})),cursor:rows.length===25?rows.at(-1).$id:null};
 }
 if(action==='scanPart'||action==='scanResult'){
  check(admin);
  const asset=id(b.asset),rowId=reviewKey(asset),scan=await read(rowId);
  check(scan?.asset===asset&&scan.result==='pending','Refresh the review queue.');
  if(action==='scanPart'){
   check(Number.isInteger(b.index)&&b.index>=0&&b.index<scan.parts);
   const part=await db.get('market_files',partId(asset,b.index));
   check(part?.asset===asset);
   return {payload:part.payload.slice(64)};
  }
  check(['clean','blocked'].includes(b.result)&&typeof b.signature==='string'&&b.signature.length<=1024);
  check(Number.isSafeInteger(b.time)&&now-b.time<86400000&&b.time<=now+60000,'Scan report expired. Scan again.');
  const statement=JSON.stringify(['solvahub-scan-v1',asset,scan.hash,scan.ext,scan.size,b.result,b.time]);
  check(verify('sha256',Buffer.from(statement),operatorKey,Buffer.from(b.signature,'base64')),'Invalid scan signature.');
  await db.save(ledger,rowId,{topic:'scanned',payload:JSON.stringify({asset,result:b.result,hash:scan.hash,ext:scan.ext,
    signature:b.signature,time:b.time,reviewer:me})});
  return {result:b.result};
 }
 if(action==='upload'||action==='put'){
  check(sellerMode&&await allowed(me));
  if(action==='upload'){
   fileKey();
   const product=await draft('products',b.id);
   check(product.kind==='digital'&&Number.isSafeInteger(b.size)&&b.size>10&&b.size<=12*1024*1024,'Choose a digital file up to 12 MiB.');
   check(['pdf','epub','mp3','mp4'].includes(b.ext),'Supported formats are PDF, EPUB, MP3 and MP4.');
   const asset=randomUUID(),parts=Math.ceil(b.size/chunkSize);
   const recovery=publicEncrypt({key:operatorKey,oaepHash:'sha256'},dataKey(asset)).toString('base64');
   await add(asset,'asset',me,'',{listing:b.id,size:b.size,ext:b.ext,parts,recovery});
   return {asset,parts,chunkSize};
  }
  const asset=id(b.asset),meta=await read(asset),i=b.index;
  check(meta?.seller===me&&Number.isInteger(i)&&i>=0&&i<meta.parts&&now-Date.parse(meta.date)<3600000);
  check(typeof b.data==='string'&&b.data.length<=chunkSize*4/3);
  const bytes=Buffer.from(b.data,'base64');
  check(bytes.length===Math.min(chunkSize,meta.size-i*chunkSize)&&bytes.toString('base64')===b.data);
  if(i===0){
   const magic=bytes.subarray(0,64).toString('latin1');
   check(({pdf:magic.startsWith('%PDF-'),epub:magic.startsWith('PK\x03\x04')&&magic.includes('application/epub+zip'),
    mp3:magic.startsWith('ID3')||(bytes[0]===255&&(bytes[1]&224)===224),mp4:magic.slice(4,8)==='ftyp'})[meta.ext],
    'File contents do not match the format.');
  }
  const previous=i===0?'':(await db.get('market_files',partId(asset,i-1)))?.payload.slice(0,64);
  check(previous!==undefined,'Upload parts in sequence.');
  const hash=createHash('sha256').update(previous).update(bytes).digest('hex');
  const key=partId(asset,i),iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',dataKey(asset),iv);
  cipher.setAAD(Buffer.from(key));
  const ciphertext=Buffer.concat([cipher.update(bytes),cipher.final()]);
  await db.add('market_files',key,{asset,payload:hash+Buffer.concat([iv,cipher.getAuthTag(),ciphertext]).toString('base64')});
  if(i===meta.parts-1){
   await add(reviewKey(asset),'scanwait',me,'',{asset,result:'pending',ext:meta.ext,size:meta.size,parts:meta.parts,recovery:meta.recovery,hash});
   await db.save(ledger,latestKey(meta.listing),{topic:'latest',seller:me,buyer:'',payload:JSON.stringify({asset})});
  }
  return {};
 }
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
  check(row&&pin&&(await allowed(pin.seller))&&!await restricted(pin.seller)&&row.$updatedAt===pin.version,'Listing unavailable. Ask the owner to republish.');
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
  let data,file;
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
    if(kind==='digital'){
     const asset=id(b.asset),meta=await read(asset);
     check(meta?.seller===me&&meta.listing===key&&meta.parts&&await db.get('market_files',partId(asset,meta.parts-1)),'Finish uploading the file first.');
     check(await clean(asset),'File pending security review or blocked.');
     file={asset,parts:meta.parts,size:meta.size,ext:meta.ext};
    }
    data={name,description,kind,currency,priceMinor,storefrontId};
   }
  }
  const published=await db.save(types[table],key,data);
  await db.save(ledger,lock,{payload:JSON.stringify({version:published.$updatedAt,sourceVersion:r.$updatedAt,file})});
  return {message:'Published. Refresh the marketplace or directory to view.'};
 }
 if(action==='start'){
  check(['products','service_provider_drafts'].includes(table));
  const {row,pin}=await publicRow(table,b.id);
  check(!await blocked(pin.seller,me)&&!await blocked(me,pin.seller),'Conversation unavailable.');
  check(pin.seller!==me,'Use a separate customer account');
  let details={name:row.businessName,kind:'inquiry'};
  if(table==='products'){
   const {name,kind,currency,priceMinor,storefrontId}=row;
   const store=await publicRow('storefronts',storefrontId);
   check(store.pin.seller===pin.seller&&priceMinor===b.priceMinor&&currency===b.currency&&name===b.name,'Listing changed. Refresh before ordering.');
   details={name,kind,currency,priceMinor,store:store.row.name,method:'cash'};
   if(kind==='digital'){check(pin.file&&await clean(pin.file.asset),'Seller must upload a protected file before taking orders.');details.file=pin.file}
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
 const other=selling?raw.buyer:raw.seller;
 const refundKey=step=>digest('refund:'+key+':'+step);
 const refundSteps=['requested','returned','received','disputed'];
 const [request,returned,received,dispute]=paid?await Promise.all(refundSteps.map(step=>read(refundKey(step)))):[];
 const refund=received?'refunded':dispute?'disputed':returned?'returned':request?'requested':null;
 if(action==='block'||action==='unblock'){
  const target=digest('blocked:'+JSON.stringify([me,other]));
  if(action==='block')await add(target,'block',me,other,{});
  else if(await blocked(me,other))await db.remove(ledger,target);
  return {};
 }
 async function report(reason,category){
  const rowId=digest(JSON.stringify(['report',key,me,category]));
  await add(rowId,'report',raw.seller,raw.buyer,{reporter:me,subject:other,order:key,category,reason,
   product:o.name,priceMinor:o.priceMinor,currency:o.currency});
 }
 if(action==='report'){
  check(typeof b.reason==='string'&&b.reason.trim()&&b.reason.length<=600,'Explain what happened in up to 600 characters.');
  await report(b.reason.trim(),'abuse');return {};
 }
 if(action==='refund'){
  check(paid&&!received&&b.confirmed===true);
  const step=b.step;
  if(step==='requested')check(!selling&&!request);
  else if(step==='returned')check(selling&&request&&!returned);
  else if(step==='received')check(!selling&&returned);
  else if(step==='disputed'){
   check(!selling&&request&&!dispute);
   await report('Buyer disputed a cash refund. Review the order with both parties.','refund');
  }else check(false);
  await add(refundKey(step),'refund',raw.seller,raw.buyer,{step,actor:me,order:key,currency:o.currency,priceMinor:o.priceMinor});
  return {};
 }
 if(action==='download'){
  const i=b.index;
  check(!selling&&paid&&digital&&grant&&!received&&o.file&&Number.isInteger(i)&&i>=0&&i<o.file.parts);
  check(await clean(o.file.asset),'File unavailable pending review.');
  const k=partId(o.file.asset,i);
  const part=await db.get('market_files',k);
  check(part?.asset===o.file.asset);
  const packed=Buffer.from(part.payload.slice(64),'base64');
  const cipher=createDecipheriv('aes-256-gcm',dataKey(o.file.asset),packed.subarray(0,12));
  cipher.setAAD(Buffer.from(k));
  cipher.setAuthTag(packed.subarray(12,28));
  const data=Buffer.concat([cipher.update(packed.subarray(28)),cipher.final()]);
  return {data:data.toString('base64')};
 }
 if(action==='thread'){
  const rows=await db.list({topic:key},b.cursor&&id(b.cursor));
  const {name,kind,store,currency,priceMinor,note}=o;
  return {name,kind,store,currency,priceMinor,note,selling,refund,refundAt:received?.date,cashReturned:!!returned,blocked:await blocked(me,other),state:received?'refunded':grant?'unlocked':decision?.state||'pending',
   date:raw.$createdAt,paidAt:paid?decision.date:null,
   messages:rows.map(r=>({...JSON.parse(r.payload),date:r.$createdAt})).reverse(),
   cursor:rows.length===25?rows.at(-1).$id:null,
   file:grant&&!selling&&!received&&o.file?{parts:o.file.parts,ext:o.file.ext,size:o.file.size}:undefined,
   link:grant&&!selling&&!received&&o.link?delivery(o.link):undefined};
 }
 if(action==='message'){
  check(!await blocked(me,other)&&!await blocked(other,me),'Messaging unavailable.');
  check(typeof b.text==='string'&&b.text.trim()&&b.text.length<=600,'Enter 1–600 characters');
  await add(randomUUID(),key,raw.seller,raw.buyer,{selling,text:b.text.trim()});
  return {};
 }
 check(o.method==='cash');
 const codeAt=(date,epoch)=>createHmac('sha256',env.MARKET_SECRET).update(JSON.stringify([key,raw.buyer,date,epoch])).digest('hex').slice(0,20).toUpperCase();
 const display=(date,epoch)=>({code:codeAt(date,epoch).match(/.{4}/g).join('-'),expires:Date.parse(date)+(epoch+1)*86400000});
 if(action==='cancel'||action==='confirm'){
  check(!decision,'Refresh this order first');
  if(action==='confirm')check(selling&&sellerMode&&(await allowed(me))&&b.received===true);
  const issue=action==='confirm'&&digital&&b.showCode===true;
  if(issue)check(env.MARKET_SECRET?.length>=32);
  const recorded=await add(paidKey,'decision',raw.seller,raw.buyer,{state:action==='cancel'?'cancelled':'paid'});
  if(issue&&recorded?.$createdAt)return display(recorded.$createdAt,0);
  return {};
 }
 check(!received&&paid&&digital&&!grant&&env.MARKET_SECRET?.length>=32);
 // A recoverable, order-specific code rotates at each 24-hour anniversary of payment.
 const epoch=Math.floor((now-Date.parse(decision.date))/86400000);
 check(Number.isSafeInteger(epoch)&&epoch>=0);
 const code=codeAt(decision.date,epoch);
 if(action==='code'){
  check(selling&&sellerMode);
  return display(decision.date,epoch);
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
  async take(slot,max){
   const t='market_limits';
   if(!await this.get(t,slot)){
    try{await this.add(t,slot,{hits:1});return true}catch(e){if(e.status!==409)throw e}
   }
   const r=await api(path(t)+'/'+slot+'/hits/increment','PATCH',{value:1});
   return r.hits<=max;
  },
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
