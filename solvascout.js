(function(){
'use strict';
const $=id=>document.getElementById(id), node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
let data=null,loading=null,lastQuery='',view='closed',generation=0;
const isMerchant=()=>!!window.SolvaAuth?.isMerchant();
const price=p=>p.currency+' '+(p.priceMinor/100).toFixed(2);
const normalized=s=>String(s??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
const link=s=>'catalog.html?store='+encodeURIComponent(s.slug);
async function rows(table){
 const config=window.SolvaAuthConfig;if(!config)throw Error('Catalog unavailable');
 const out=[];let cursor=null;
 do{const url=new URL(config.endpoint+'/tablesdb/solvahub/tables/'+table+'/rows');for(const q of [{method:'limit',values:[50]},...(cursor?[{method:'cursorAfter',values:[cursor]}]:[])])url.searchParams.append('queries[]',JSON.stringify(q));const r=await fetch(url,{headers:{'X-Appwrite-Project':config.projectId},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Catalog unavailable');const page=(await r.json()).rows;if(!Array.isArray(page))throw Error('Invalid catalog');out.push(...page);cursor=page.length===50?page.at(-1).$id:null}while(cursor&&out.length<500);
 return {rows:out,limited:!!cursor};
}
async function load(force=false){
 if(data&&!force)return data;if(loading)return loading;
 loading=Promise.all([rows('public_storefronts'),rows('public_products')]).then(([s,p])=>{
 const stores=s.rows.filter(x=>typeof x.name==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x.slug));const map=new Map(stores.map(x=>[x.$id,x]));
 const products=p.rows.filter(x=>map.has(x.storefrontId)&&typeof x.name==='string'&&['XCD','USD'].includes(x.currency)&&Number.isInteger(x.priceMinor)&&x.priceMinor>=0).map(x=>({...x,store:map.get(x.storefrontId)}));
 return data={stores,products,limited:s.limited||p.limited};
 }).finally(()=>{loading=null});return loading;
}
function card(p){const n=node('article');n.className='scout-product';const kind=node('span',p.kind||'Product');kind.className='pill';const a=node('a','Visit store');a.href=link(p.store);const cost=node('div',price(p));cost.className='scout-price';n.append(kind,node('h3',p.name),node('p',p.store.name),node('p',p.description||''),cost,a);return n}
function storeCard(s){const n=node('article');n.className='scout-product';const a=node('a','Explore store →');a.href=link(s);n.append(node('h3',s.name),node('p',s.description||''),a);return n}
function match(p,q){return !q||normalized([p.name,p.description,p.store.name,p.kind].join(' ')).includes(normalized(q))}
async function render(){
 const status=$('scout-catalog-status'),grid=$('scout-products'),stores=$('scout-stores');if(!status||!grid||!stores)return;
 const g=++generation;status.textContent='Loading published products…';
 try{const d=await load();if(g!==generation)return;const q=$('scout-search').value.trim(),kind=$('scout-kind').value,currency=$('scout-currency').value,sort=$('scout-sort').value;
 let items=d.products.filter(p=>match(p,q)&&(kind==='all'||p.kind===kind)&&(currency==='all'||p.currency===currency));
 if(sort==='price')items.sort((a,b)=>a.currency.localeCompare(b.currency)||a.priceMinor-b.priceMinor);
 grid.replaceChildren(...items.map(card));stores.replaceChildren(...d.stores.filter(s=>!q||normalized(s.name+' '+(s.description||'')).includes(normalized(q))).map(storeCard));
 status.textContent=items.length?items.length+' published product(s).'+(currency==='all'&&sort==='price'?' Prices sorted within each currency.':''):'No matching published products. New listings will appear after approval.';
 if(d.limited)status.textContent+=' Showing up to 500 records per catalog table.';
 if(!stores.children.length)stores.append(node('p','No matching published stores.'));
 }catch{if(g===generation){grid.replaceChildren();stores.replaceChildren();status.textContent='The published catalog could not be loaded. Try again using Refresh listings.'}}
}
function say(text,who='assistant',products=[]){const log=$('scout-log'),n=node('div',text);n.className='scout-msg '+who;for(const p of products){const a=node('a',p.name+' · '+price(p)+' · '+p.store.name);a.href=link(p.store);n.append(a)}log.append(n);while(log.children.length>28)log.firstElementChild.remove();log.scrollTop=log.scrollHeight}
function setView(next){view=next;$('scout-panel').hidden=next!=='open';$('scout-launch').hidden=next!=='closed';$('scout-restore').hidden=next!=='hidden'||isMerchant();$('scout-launch').setAttribute('aria-expanded',String(next==='open'));if(next==='open')$('scout-input').focus()}
function open(){if(isMerchant())return;if(!window.SolvaAuth?.canScout()){window.SolvaMembership?.open();return}setView('open')}
function filters(text){
 const raw=normalized(text), budget=raw.match(/(?:under|below|less than|up to|max(?:imum)?|budget(?: of)?|within|at most)\s*(?:(ec\$|us\$|xcd|usd|\$)\s*)?(\d+(?:\.\d{1,2})?)(?:\s*(xcd|usd|ec dollars|us dollars))?/i);
 const currency=/(?:\busd\b|us\$|us dollars)/i.test(raw)?'USD':/(?:\bxcd\b|ec\$|ec dollars)/i.test(raw)?'XCD':budget?'XCD':null;
 const cap=budget?Math.round(Number(budget[2])*100):null;
 let term=raw.replace(/(?:under|below|less than|up to|max(?:imum)?|budget(?: of)?|within|at most)\s*(?:(?:ec\$|us\$|xcd|usd|\$)\s*)?\d+(?:\.\d{1,2})?(?:\s*(?:xcd|usd|ec dollars|us dollars))?/gi,' ').replace(/\b(?:find|show|me|the|a|an|some|best|deal|deals|cheap|cheapest|affordable|products?|items?|please|compare|prices?|for|on|in|any|what|is|are|available|shopping|shop|looking|i|want|need|with|help|buy|can|you|list|all|lowest|cost|offers?|and)\b/g,' ').replace(/[^a-z0-9\s-]/g,' ').trim().replace(/\s+/g,' ');
 if(/^(hello|hi|hey|thanks|thank you)$/.test(raw))term='';
 return {term,currency,cap};
}
async function respond(text){
 const {term,currency,cap}=filters(text);try{const d=await load(true);if(!window.SolvaAuth?.canScout())return;
 if(/^(hi|hello|hey|thanks|thank you)[!. ]*$/i.test(text)){say('Hi! Tell me what you are looking for, or give me a budget such as “under EC$50”.');return}
 let found=d.products.filter(p=>(!currency||p.currency===currency)&&(cap===null||p.priceMinor<=cap)&&(!term||term.split(' ').every(t=>{const hay=normalized([p.name,p.description,p.store.name,p.kind].join(' '));return hay.includes(t)||(t.endsWith('s')&&hay.includes(t.slice(0,-1)))})));
 found.sort((a,b)=>a.currency.localeCompare(b.currency)||a.priceMinor-b.priceMinor);
 if(!d.products.length){say('There are no published products to compare yet. I won’t invent deals. Browse published stores or check back when listings are available.');return}
 if(!found.length){say('I couldn’t find a published match'+(cap!==null?' within '+currency+' '+(cap/100).toFixed(2):'')+'. Try a broader product name or budget.');return}
 const limited=d.limited?' This is based on the first 500 records per table.':'';
 const note=currency?' Prices are in '+currency+'.':' Prices are grouped by currency; no exchange-rate conversion.';
 say('Found '+found.length+' matching published listing(s). Here are the lowest listed prices first.'+note+' These are listed prices, not verified discounts or total checkout costs.'+limited,'assistant',found.slice(0,5));
 }catch{say('The published catalog is unavailable right now. Please try again. I won’t invent prices or offers.')}
}
$('scout-launch').onclick=open;$('scout-min').onclick=()=>setView('closed');$('scout-hide').onclick=()=>setView('hidden');$('scout-restore').onclick=open;
for(const b of document.querySelectorAll('[data-open-scout]'))b.onclick=open;
$('scout-form').onsubmit=e=>{e.preventDefault();const t=$('scout-input').value.trim();if(!t||!window.SolvaAuth?.canScout())return;$('scout-input').value='';say(t,'user');respond(t)};
for(const b of document.querySelectorAll('[data-scout-query]'))b.onclick=()=>{if(window.SolvaAuth?.canScout()){say(b.dataset.scoutQuery,'user');respond(b.dataset.scoutQuery)}};
$('buyer-search-form').onsubmit=e=>{e.preventDefault();$('scout-search').value=$('buyer-search').value.trim();location.hash='marketplace';render()};
for(const id of ['scout-search','scout-kind','scout-currency','scout-sort'])$(id).addEventListener(id==='scout-search'?'input':'change',render);
$('scout-refresh').onclick=()=>{data=null;render()};
function route(){if(location.hash.startsWith('#marketplace'))render()}
function sync(){const m=isMerchant()||!window.SolvaAuth?.canScout();$('scout-float').hidden=m;$('scout-restore').hidden=m||view!=='hidden';if(m){view='closed';$('scout-panel').hidden=true;$('scout-launch').hidden=false;$('scout-log').replaceChildren();say('Hi! I’m Scout. Tell me what you are looking for and your budget.')}else route()}
window.addEventListener('solva:account-changed',sync);window.addEventListener('hashchange',route);window.SolvaScout={open,render};sync();
})();