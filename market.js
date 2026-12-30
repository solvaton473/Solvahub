(()=>{
'use strict';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
function button(label,fn){
 const b=el('button',label);b.type='button';b.className='btn outline small';
 b.onclick=async()=>{
  b.disabled=true;
  try{await fn()}catch(e){if(b.isConnected)alert(e.message||'Please refresh and try again.')}
  finally{b.disabled=false}
 };
 return b;
}
const call=data=>window.SolvaAuth.market(data);
function panel(title){
 if(!SolvaAuth.getDisplayName()){SolvaAuth.open();return}
 window.modal(title,'<div id="market-panel"></div>');
 return document.getElementById('market-panel');
}
const amount=p=>p.currency?p.currency+' '+(p.priceMinor/100).toFixed(2):'Service inquiry';
const date=d=>new Date(d).toLocaleString();
function field(root,label,type){
 const group=el('div'),l=el('label',label),input=el(type?'input':'textarea');
 group.className='formgroup';if(type!=='file')input.maxLength=type==='url'?1500:600;
 input.autocomplete='off';if(type)input.type=type;
 input.id='market-field-'+root.querySelectorAll('input,textarea').length;
 l.htmlFor=input.id;group.append(l,input);root.append(group);return input;
}
async function upload(file,id,progress){
 if(!file)throw Error('Select the file to deliver.');
 const ext=file.name.split('.').pop().toLowerCase();
 const {asset,parts,chunkSize}=await call({action:'upload',id,ext,size:file.size});
 for(let index=0;index<parts;index++){
  if(!progress.isConnected)throw Error('Upload interrupted');
  progress.textContent='Uploading part '+(index+1)+' of '+parts;
  const bytes=new Uint8Array(await file.slice(index*chunkSize,(index+1)*chunkSize).arrayBuffer());
  let binary='';
  for(let n=0;n<bytes.length;n+=8192)binary+=String.fromCharCode(...bytes.subarray(n,n+8192));
  await call({action:'put',asset,index,data:btoa(binary)});
 }
 progress.textContent='File queued for security review. Reopen Publish after approval.';return asset;
}
function purchase(root,r,run,reload,id){
 if(r.file){
  const progress=el('p');progress.setAttribute('role','status');
  root.append(el('p','Seller file · '+r.file.ext.toUpperCase()+' · '+Math.ceil(r.file.size/1024)+' KiB. Scan downloads before opening.'),
   button('Download purchase',async()=>{
    const parts=[];
    for(let index=0;index<r.file.parts;index++){
     if(!root.isConnected)return;
     progress.textContent='Downloading part '+(index+1)+' of '+r.file.parts;
     const {data}=await run('download',{index});
     parts.push(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
    }
    if(!root.isConnected)return;
    const blob=new Blob(parts,{type:'application/octet-stream'});
    if(blob.size!==r.file.size)throw Error('Incomplete file. Retry download.');
    const a=el('a','Save file');a.href=URL.createObjectURL(blob);
    a.download='SolvaHub-'+id.slice(-8)+'.'+r.file.ext;
    root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    progress.textContent='Download prepared.';
   }),progress);
 }
 if(!r.paidAt)return;
 function step(label,value,question){
  root.append(button(label,async()=>{
   if(confirm(question+' · '+amount(r)+' · #'+id.slice(-8))){
    await run('refund',{step:value,confirmed:true});if(root.isConnected)await reload();
   }
  }));
 }
 if(r.refund==='refunded'){root.append(el('p','Full cash refund confirmed on '+date(r.refundAt)+'. Digital access has ended.'));return}
 if(r.refund)root.append(el('p','Full cash refund · '+r.refund+'. Arrange repayment in person. SolvaHub does not transfer funds.'));
 if(!r.selling&&!r.refund)step('Request full refund','requested','Ask the seller to return the full cash payment?');
 if(r.selling&&r.refund&&!r.cashReturned)step('Record cash returned','returned','Have you physically returned the full amount to the buyer?');
 if(!r.selling&&r.cashReturned)step('Confirm refund received','received','Have you received the full cash refund? This ends digital access permanently.');
 if(!r.selling&&r.refund&&r.refund!=='disputed')step('Dispute missing refund','disputed','Send the missing refund to SolvaHub for review?');
}
async function reports(cursor){
 const root=panel('Admin · Safety & refunds');if(!root)return;
 const r=await call({action:'reports',cursor});
 root.append(button('Seller applications',()=>review()),el('p','Review reports before acting. Restrictions stop new sales, messages and uploads. Refunds remain available. Resolving a report never confirms a cash payment.'));
 if(!r.items.length)root.append(el('p','No reports.'));
 for(const p of r.items){
  const row=el('section');row.className='record';
  row.append(el('h3',p.category+' · '+(p.resolved?'Resolved':'Open')),el('p',p.product+' · #'+p.order.slice(-8)+' · '+amount(p)),el('p',p.reason),el('small',date(p.date)+' · Reporter '+p.reporter+' · Reported account '+p.subject));
  const actions=el('div');
  for(const mode of [p.restricted?'restore':'restrict',...(!p.resolved?['resolve']:[])]){
   const label={restrict:'Restrict account',restore:'Restore account',resolve:'Resolve report'}[mode];
   actions.append(button(label,async()=>{
    if(!confirm(label+' for '+p.subject+'?'))return;
    await call({action:'moderate',mode,id:p.key});if(root.isConnected)await reports(cursor);
   }));
  }
  row.append(actions);root.append(row);
 }
 if(r.cursor)root.append(button('Older reports',()=>reports(r.cursor)));
}
function saveJson(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 const a=el('a','Save');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function scans(cursor){
 const root=panel('Admin · File review');if(!root)return;
 const r=await call({action:'scanQueue',cursor});
 root.append(button('Seller applications',()=>review()),el('p','Download the encrypted package. Run the SolvaHub operator scan on the enrolled Windows PC. Import only its signed receipt. Files without a passing scan stay private.'));
 if(!r.items.length)root.append(el('p','No files waiting.'));
 for(const meta of r.items){
  const row=el('section');row.className='record';
  const status=el('p');status.setAttribute('role','status');
  row.append(el('strong',meta.ext.toUpperCase()+' · '+Math.ceil(meta.size/1024)+' KiB · '+date(meta.date)),el('p',meta.asset));
  row.append(button('Save encrypted package',async()=>{
   const parts=[];
   for(let index=0;index<meta.parts;index++){
    if(!root.isConnected)return;
    status.textContent='Preparing '+(index+1)+' of '+meta.parts;
    parts.push((await call({action:'scanPart',asset:meta.asset,index})).payload);
   }
   if(!root.isConnected)return;
   saveJson({meta,parts},meta.asset+'.solvascan');
   status.textContent='Package prepared. Return with the signed scan receipt.';
  }));
  const input=field(row,'Signed receipt','file');input.accept='.json';
  row.append(button('Verify receipt',async()=>{
   const f=input.files[0];if(!f||f.size>4096)throw Error('Choose a scan receipt.');
   const {asset,result,signature,time}=JSON.parse(await f.text());
   if(asset!==meta.asset)throw Error('Receipt belongs to a different file.');
   await call({action:'scanResult',asset,result,time,signature});
   if(root.isConnected)await scans(cursor);
  }),status);root.append(row);
 }
 if(r.cursor)root.append(button('Older uploads',()=>scans(r.cursor)));
}
async function publish(table,p){
 const root=panel('Publish · '+(p.name||p.businessName));if(!root)return;
 root.append(el('p',table==='service_provider_drafts'?'Your service details, phone and email will be public. Save consent first.':'Publish your saved listing. Store descriptions and product details will be public.'));
 const file=p.kind==='digital'?field(root,'Protected file · PDF, EPUB, MP3 or MP4 · up to 12 MiB','file'):null;
 if(file)file.accept='.pdf,.epub,.mp3,.mp4';
 const progress=el('p');progress.setAttribute('role','status');root.append(progress);
 let approved;
 if(file){
  const latest=await call({action:'scanStatus',id:p.$id});
  if(!root.isConnected)return;
  if(latest.asset)root.append(el('p','Latest upload · '+latest.ext+' · '+date(latest.date)+' · '+latest.result));
  root.append(el('p','Files must pass security review before sale. Reopen Publish to check the result. A new upload replaces the current submission for future sales.'));
  root.append(button('Submit for scanning',async()=>{
   await upload(file.files[0],p.$id,progress);
   if(root.isConnected)await publish(table,p);
  }));
  if(latest.result!=='clean')return;
  approved=latest.asset;
 }
 root.append(button(file?'Publish scanned file':'Publish listing',async()=>{
  const r=await call({action:'publish',table,id:p.$id,asset:approved});
  root.replaceChildren(el('p',r.message),button('Back',()=>SolvaCommerce.open(table)));
 }));
}
async function withdraw(table,p){
 if(confirm('Remove this listing from public view? Existing orders remain available.')){
  const r=await call({action:'withdraw',table,id:p.$id});alert(r.message);
 }
}
function start(table,p){
 const root=panel(table==='products'?'Pay cash in person':'Request a quote');if(!root)return;
 root.append(el('h3',p.name||p.businessName),el('p',amount(p)));
 if(table==='products')root.append(el('p','One item. Arrange pickup with the seller here. No money is taken online.'+(p.kind==='digital'?' After payment, ask for your access code.':'')));
 const terms=el('a','Read refund, dispute and privacy policies');terms.href='policies.html';terms.target='_blank';terms.rel='noopener noreferrer';root.append(terms);
 const note=field(root,'Message to the provider or store · 600 characters max');
 const requestId=crypto.randomUUID();
 root.append(button(table==='products'?'Request cash order':'Send inquiry',async()=>{
  await call({action:'start',table,id:p.$id,name:p.name,currency:p.currency,priceMinor:p.priceMinor,note:note.value,requestId});
  if(root.isConnected)await inbox(false);
 }));
}
async function inbox(sales=false,cursor){
 const root=panel('Orders & messages');if(!root)return;
 const nav=el('div');nav.className='quick';
 nav.append(button('My purchases & requests',()=>inbox()),button('Sales & inquiries',()=>inbox(true)));
 root.append(nav,el('h3',sales?'Sales & inquiries':'Purchases & requests'));
 const status=el('p','Loading…');root.append(status);
 try{
  const r=await call({action:'inbox',sales,cursor});
  status.textContent=r.items.length?'Select an item to view messages and payment details.':'Nothing here yet.';
  for(const p of r.items){
   const row=el('div');row.className='record';
   row.append(el('p',[p.store,p.name,amount(p),date(p.date),'#'+p.key.slice(-8)].filter(Boolean).join(' · ')),button('View',()=>thread(p.key)));
   root.append(row);
  }
  if(r.cursor)root.append(button('Older entries',()=>inbox(sales,r.cursor)));
 }catch(e){status.textContent=e.message}
}
async function thread(id,cursor,firstCode){
 const root=panel('Conversation · #'+id.slice(-8));if(!root)return;
 const run=(action,data)=>call({action,id,...data});
 const reload=()=>thread(id);
 const status=el('p','Loading…');root.append(status);
 try{
  const r=await run('thread',{cursor});
  if(!root.isConnected)return;
  status.remove();
  root.append(button('Back to inbox',()=>inbox(r.selling)),button('Refresh',reload),el('h3',[r.store,r.name].filter(Boolean).join(' · ')));
  if(r.currency){
   root.append(el('p',amount(r)+' · Cash in person · '+r.state+(r.paidAt?' · Received '+date(r.paidAt):'')));
   if(r.state==='pending'){
    if(r.selling)root.append(button('Confirm cash received',async()=>{
     if(confirm('Have you received '+amount(r)+' in cash for #'+id.slice(-8)+'? This marks it paid.'+(r.kind==='digital'?' The private buyer code will appear on this screen.':'' ))){
      const result=await run('confirm',{received:true,showCode:r.kind==='digital'});if(root.isConnected)await thread(id,undefined,result);
     }
    }));
    root.append(button('Cancel order',async()=>{if(confirm('Cancel this unpaid order?')){await run('cancel');if(root.isConnected)await reload()}}));
   }
   if(r.state==='paid'&&r.kind==='digital'){
    if(r.selling){
     const output=el('p');output.setAttribute('role','status');
     const show=x=>{output.textContent=x.code+' · Valid until '+date(x.expires)+'. Give this privately to the buyer. Open again after expiry for a fresh code.'};
     if(firstCode?.code)show(firstCode);
     root.append(button('Show access code',async()=>{
      show(await run('code'));
     }),output);
    }else{
     const code=field(root,'Access code from seller','text');
     root.append(button('Unlock purchase',async()=>{await run('redeem',{code:code.value});if(root.isConnected)await reload()}));
    }
   }
   purchase(root,r,run,reload,id);
   if(r.link){
    const a=el('a','Open digital purchase ↗');a.href=r.link;a.target='_blank';a.rel='noopener noreferrer';a.className='btn primary';
    root.append(el('p','External delivery by '+new URL(r.link).hostname),a);
   }
  }
  root.append(el('h3','Messages'),el('p','Customer · '+date(r.date)),el('p',r.note));
  if(r.cursor)root.append(button('Earlier messages',()=>thread(id,r.cursor)));
  for(const m of r.messages)root.append(el('strong',(m.selling?'Seller':'Customer')+' · '+date(m.date)),el('p',m.text));
  root.append(button(r.blocked?'Unblock account':'Block account',async()=>{
   await run(r.blocked?'unblock':'block');if(root.isConnected)await reload();
  }),button('Report abuse',async()=>{
   const reason=prompt('Describe the problem for SolvaHub. Leave out passwords and payment details.');
   if(reason?.trim()){await run('report',{reason});alert('Report sent to SolvaHub.')}
  }));
  if(r.blocked)return;
  const reply=field(root,'Reply · 600 characters max');
  root.append(button('Send reply',async()=>{await run('message',{text:reply.value});if(root.isConnected)await reload()}));
 }catch(e){root.append(el('p',e.message))}
}
async function access(){
 const root=panel('Seller approval');if(!root)return;
 const r=await call({action:'access'});
 root.append(el('h3','Seller status · '+r.state));
 if(r.state==='unregistered'){
  root.append(el('p','Apply to publish stores, products and services. Your verified account email and business name will be shared with the administrator.'));
  const name=field(root,'Business or professional name','text');name.maxLength=150;
  root.append(button('Request approval',async()=>{
   await call({action:'apply',name:name.value});
   if(root.isConnected)await access();
  }));
 }
 if(r.state==='approved')root.append(el('p','You can publish saved listings and confirm in-person cash payments.'));
 if(r.state==='pending')root.append(el('p','SolvaHub is reviewing your request. You can save drafts while you wait.'));
 if(r.admin)root.append(button('Review seller applications',()=>review()));
}
async function review(cursor){
 const root=panel('Admin · Seller applications');if(!root)return;
 const r=await call({action:'applications',cursor});
 root.append(button('File review',()=>scans()),button('Safety & refunds',()=>reports()),button('Refresh list',()=>review()),el('p','Approval permits public listings and cash confirmations. Suspension stops new orders and confirmations. Withdraw existing listings separately.'));
 if(!r.items.length)root.append(el('p','No applications yet.'));
 for(const item of r.items){
  const row=el('section');row.className='record';
  row.append(el('h3',item.name),el('p',item.email+' · '+item.state),el('small',item.uid+' · '+date(item.date)));
  const actions=el('div');actions.className='quick';
  const choices=item.state==='approved'?[['Suspend','suspended']]:[['Approve','approved'],...(item.state==='pending'?[['Decline','declined']]:[])];
  for(const [label,state] of choices)actions.append(button(label,async()=>{
   if(!confirm(label+' seller access for '+item.email+'?'))return;
   await call({action:'review',uid:item.uid,state,previous:item.state});
   if(root.isConnected)await review(cursor);
  }));
  row.append(actions);root.append(row);
 }
 if(r.cursor)root.append(button('Older applications',()=>review(r.cursor)));
}
const adminButton=document.getElementById('market-admin');
let session=0;
async function checkAdmin(){
 const version=++session;adminButton.hidden=true;
 if(!SolvaAuth.getDisplayName())return;
 try{const r=await call({action:'access'});if(session===version)adminButton.hidden=!r.admin}catch{}
}
adminButton.onclick=async()=>{try{await review()}catch(e){alert(e.message)}};
window.addEventListener('solva:account-changed',checkAdmin);
checkAdmin();
window.SolvaMarket={access,publish,withdraw,start,inbox};
document.getElementById('service-inbox').onclick=()=>inbox(SolvaAuth.isMerchant());
document.getElementById('market-inbox').onclick=()=>inbox();
window.addEventListener('solva:account-changed',()=>{if(document.getElementById('market-panel'))window.closeModal()});
document.getElementById('modal').addEventListener('close',()=>document.getElementById('market-panel')?.remove());
})();
