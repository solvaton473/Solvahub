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
 group.className='formgroup';input.maxLength=type==='url'?1500:600;
 input.autocomplete='off';if(type)input.type=type;
 input.id='market-field-'+root.querySelectorAll('input,textarea').length;
 l.htmlFor=input.id;group.append(l,input);root.append(group);return input;
}
function publish(table,p){
 const root=panel('Publish · '+(p.name||p.businessName));if(!root)return;
 root.append(el('p',table==='service_provider_drafts'?'Your service details, phone and email will be public. Save consent first.':'Publish your saved listing. Store descriptions and product details will be public.'));
 const link=p.kind==='digital'?field(root,'Private HTTPS link to your book, PDF or class. Use a host with access controls. Never put it in the description.','url'):null;
 root.append(button('Publish listing',async()=>{
  const r=await call({action:'publish',table,id:p.$id,link:link?.value.trim()});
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
async function thread(id,cursor){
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
     if(confirm('Have you received '+amount(r)+' in cash for #'+id.slice(-8)+'? This marks it paid.')){
      await run('confirm',{received:true});if(root.isConnected)await reload();
     }
    }));
    root.append(button('Cancel order',async()=>{if(confirm('Cancel this unpaid order?')){await run('cancel');if(root.isConnected)await reload()}}));
   }
   if(r.state==='paid'&&r.kind==='digital'){
    if(r.selling){
     const output=el('p');output.setAttribute('role','status');
     root.append(button('Show access code',async()=>{
      const x=await run('code');output.textContent=x.code+' · Valid until '+date(x.expires)+'. Give this privately to the buyer. Open again after expiry for a fresh code.';
     }),output);
    }else{
     const code=field(root,'Access code from seller','text');
     root.append(button('Unlock purchase',async()=>{await run('redeem',{code:code.value});if(root.isConnected)await reload()}));
    }
   }
   if(r.link){
    const a=el('a','Open digital purchase ↗');a.href=r.link;a.target='_blank';a.rel='noopener noreferrer';a.className='btn primary';
    root.append(el('p','External delivery by '+new URL(r.link).hostname),a);
   }
  }
  root.append(el('h3','Messages'),el('p','Customer · '+date(r.date)),el('p',r.note));
  if(r.cursor)root.append(button('Earlier messages',()=>thread(id,r.cursor)));
  for(const m of r.messages)root.append(el('strong',(m.selling?'Seller':'Customer')+' · '+date(m.date)),el('p',m.text));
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
 root.append(button('Refresh list',()=>review()),el('p','Approval permits public listings and cash confirmations. Suspension stops new orders and confirmations. Withdraw existing listings separately.'));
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
