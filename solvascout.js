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
function card(p){const n=node('article');n.className='scout-product';const kind=node('span',p.kind||'Product');kind.className='pill';const a=node('a','Visit store');a.href=link(p.store);const cost=node('div',price(p));cost.className='scout-price';n.append(kind,node('h3',p.name),node('p',p.store.name),node('p',p.description||''),cost,a);
 if(p.priceMinor>0&&p.kind!=='membership'){
 const cash=node('button','Pay cash in person');cash.type='button';cash.className='btn primary small';cash.onclick=()=>SolvaMarket.start('products',p);n.append(cash)}
 return n}
function storeCard(s){const n=node('article');n.className='scout-product';const a=node('a','Explore store →');a.href=link(s);n.append(node('h3',s.name),node('p',s.description||''),a);return n}
function match(p,q){return !q||normalized([p.name,p.description,p.store.name,p.kind].join(' ')).includes(normalized(q))}
async function render(){
 const status=$('scout-catalog-status'),grid=$('scout-products'),stores=$('scout-stores');if(!status||!grid||!stores)return;
 const g=++generation;status.textContent='Loading published products…';
 try{const d=await load();if(g!==generation)return;const q=$('scout-search').value.trim(),kind=$('scout-kind').value,currency=$('scout-currency').value,sort=$('scout-sort').value;
 let items=d.products.filter(p=>match(p,q)&&(kind==='all'||p.kind===kind)&&(currency==='all'||p.currency===currency));
 if(sort==='price')items.sort((a,b)=>a.currency.localeCompare(b.currency)||a.priceMinor-b.priceMinor);
 const target=new URLSearchParams(location.search).get('product');
 if(target)items.sort((a,b)=>Number(b.$id===target)-Number(a.$id===target));
 grid.replaceChildren(...items.map(card));stores.replaceChildren(...d.stores.filter(s=>!q||normalized(s.name+' '+(s.description||'')).includes(normalized(q))).map(storeCard));
 status.textContent=items.length?items.length+' published product(s).'+(currency==='all'&&sort==='price'?' Prices sorted within each currency.':''):'No matching published products. New listings will appear after approval.';
 if(d.limited)status.textContent+=' Showing up to 500 records per catalog table.';
 if(!stores.children.length)stores.append(node('p','No matching published stores.'));
 }catch{if(g===generation){grid.replaceChildren();stores.replaceChildren();status.textContent='The published catalog could not be loaded. Try again using Refresh listings.'}}
}
function say(text,who='assistant',products=[]){const log=$('scout-log'),n=node('div',text);n.className='scout-msg '+who;for(const p of products){const a=node('a',p.name+' · '+price(p)+' · '+p.store.name);a.href=link(p.store);n.append(a)}log.append(n);while(log.children.length>28)log.firstElementChild.remove();log.scrollTop=log.scrollHeight}
const float=$('scout-float'),launcher=$('scout-launch'),panel=$('scout-panel'),restore=$('scout-restore'),handle=$('sera-drag'),input=$('scout-input');
const prefsKey='sera-assistant-position-v1';
let pos={x:null,y:null},desired='closed',drag=null,suppressClick=false,eligible=false;
try{const saved=JSON.parse(localStorage.getItem(prefsKey)||'{}');pos={x:Number.isFinite(saved.x)?saved.x:null,y:Number.isFinite(saved.y)?saved.y:null};desired=['open','closed','hidden'].includes(saved.view)?saved.view:'closed'}catch{}
function allowed(){return !!window.SolvaAuth?.isChecked()&&!isMerchant()} // Guest browsing is buyer mode; no paid entitlement required.
let roleEpoch=0;
function persist(){try{localStorage.setItem(prefsKey,JSON.stringify({x:pos.x,y:pos.y,view:desired}))}catch{}}
function bounds(){const w=innerWidth,h=innerHeight,r=float.getBoundingClientRect();return {x:Math.max(8,w-r.width-8),y:Math.max(8,h-r.height-8)}}
function clamp(){if(float.hidden||!allowed())return;const b=bounds();float.style.right='auto';float.style.bottom='auto';float.style.left=Math.max(8,Math.min(pos.x===null?b.x-8:pos.x,b.x))+'px';float.style.top=Math.max(8,Math.min(pos.y===null?b.y-8:pos.y,b.y))+'px'}
function apply(focus=false){eligible=allowed();view=desired;float.hidden=!eligible||view==='hidden';panel.hidden=view!=='open';launcher.hidden=view!=='closed';restore.hidden=!eligible||view!=='hidden';$('sera-hide-small').hidden=view!=='closed';launcher.setAttribute('aria-expanded',String(eligible&&view==='open'));if(eligible){clamp();if(focus)(view==='open'?input:view==='closed'?launcher:restore).focus()}}
function setView(next,focus=true){if(!allowed())return;desired=next;apply(focus);persist()}
function open(){if(allowed())setView('open')}
function start(e){if(!allowed()||e.button!==0||e.isPrimary===false)return;const r=float.getBoundingClientRect();drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:r.left,y:r.top,moved:false,handle:e.currentTarget};try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}}
function move(e){if(!drag||drag.id!==e.pointerId||!allowed())return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;if(Math.hypot(dx,dy)>5)drag.moved=true;if(drag.moved){pos={x:drag.x+dx,y:drag.y+dy};clamp()}}
function end(e){if(!drag||drag.id!==e.pointerId)return;if(drag.moved&&allowed()){const r=float.getBoundingClientRect();pos={x:r.left,y:r.top};persist();suppressClick=drag.handle===launcher;if(suppressClick)setTimeout(()=>suppressClick=false,300)}drag=null}
function keyboard(e){if(!allowed()||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const r=float.getBoundingClientRect();pos={x:r.left+(e.key==='ArrowRight'?20:e.key==='ArrowLeft'?-20:0),y:r.top+(e.key==='ArrowDown'?20:e.key==='ArrowUp'?-20:0)};clamp();const p=float.getBoundingClientRect();pos={x:p.left,y:p.top};persist()}
for(const el of [launcher,handle]){el.addEventListener('pointerdown',start);el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end);el.addEventListener('keydown',keyboard)}
window.addEventListener('resize',clamp);window.visualViewport?.addEventListener('resize',clamp);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&eligible&&view==='open'&&float.contains(document.activeElement)){e.preventDefault();setView('closed')}});
function filters(text){
 const raw=normalized(text), budget=raw.match(/(?:under|below|less than|up to|max(?:imum)?|budget(?: of)?|within|at most)\s*(?:(ec\$|us\$|xcd|usd|\$)\s*)?(\d+(?:\.\d{1,2})?)(?:\s*(xcd|usd|ec dollars|us dollars))?/i);
 const currency=/(?:\busd\b|us\$|us dollars)/i.test(raw)?'USD':/(?:\bxcd\b|ec\$|ec dollars)/i.test(raw)?'XCD':budget?'XCD':null;
 const cap=budget?Math.round(Number(budget[2])*100):null;
 let term=raw.replace(/(?:under|below|less than|up to|max(?:imum)?|budget(?: of)?|within|at most)\s*(?:(?:ec\$|us\$|xcd|usd|\$)\s*)?\d+(?:\.\d{1,2})?(?:\s*(?:xcd|usd|ec dollars|us dollars))?/gi,' ').replace(/\b(?:find|show|me|the|a|an|some|best|deal|deals|cheap|cheapest|affordable|products?|items?|please|compare|prices?|for|on|in|any|what|is|are|available|shopping|shop|looking|i|want|need|with|help|buy|can|you|list|all|lowest|cost|offers?|and)\b/g,' ').replace(/[^a-z0-9\s-]/g,' ').trim().replace(/\s+/g,' ');
 if(/^(hello|hi|hey|thanks|thank you)$/.test(raw))term='';
 return {term,currency,cap};
}
async function respond(text){
 if(!allowed())return;const epoch=roleEpoch;
 if(/\b(plumb(?:er|ing)|electric(?:ian|al)|carpenter|carpentry|service provider|services|mechanic|cleaner|landscap(?:er|ing))\b/i.test(text)){say('Explore SolvaServices to find published professionals by trade and location. You can contact providers for a quote.');const a=node('a','Browse SolvaServices');a.href='#services';$('scout-log').lastElementChild.append(a);return}
 if(/^(hi|hello|hey|thanks|thank you)[!. ]*$/i.test(text)){say('Hi! Tell me what you are looking for, or give me a budget such as “under EC$50”.');return}
 const {term,currency,cap}=filters(text);try{const d=await load(true);if(!allowed()||epoch!==roleEpoch)return;
 let found=d.products.filter(p=>(!currency||p.currency===currency)&&(cap===null||p.priceMinor<=cap)&&(!term||term.split(' ').every(t=>{const hay=normalized([p.name,p.description,p.store.name,p.kind].join(' '));return hay.includes(t)||(t.endsWith('s')&&hay.includes(t.slice(0,-1)))})));
 found.sort((a,b)=>a.currency.localeCompare(b.currency)||a.priceMinor-b.priceMinor);
 if(!d.products.length){say('There are no published products to compare yet. I won’t invent deals. Browse published stores or check back when listings are available.');return}
 if(!found.length){say('I couldn’t find a published match'+(cap!==null?' within '+currency+' '+(cap/100).toFixed(2):'')+'. Try a broader product name or budget.');return}
 const limited=d.limited?' This is based on the first 500 records per table.':'';
 const note=currency?' Prices are in '+currency+'.':' Prices are grouped by currency; no exchange-rate conversion.';
 say('Found '+found.length+' matching published listing(s). Here are the lowest listed prices first.'+note+' These are listed prices, not verified discounts or total checkout costs.'+limited,'assistant',found.slice(0,5));
 }catch{if(allowed()&&epoch===roleEpoch)say('The published catalog is unavailable right now. Please try again. I won’t invent prices or offers.')}
}
launcher.onclick=()=>{if(suppressClick){suppressClick=false;return}open()};$('scout-min').onclick=()=>setView('closed');$('scout-hide').onclick=()=>setView('hidden');restore.onclick=()=>setView('closed');$('sera-hide-small').onclick=()=>setView('hidden');$('sera-reset-position').onclick=()=>{pos={x:null,y:null};clamp();persist()};
for(const b of document.querySelectorAll('[data-open-scout]'))b.onclick=open;
$('scout-form').onsubmit=e=>{e.preventDefault();const t=$('scout-input').value.trim();if(!t||!allowed())return;$('scout-input').value='';say(t,'user');respond(t)};
for(const b of document.querySelectorAll('[data-scout-query]'))b.onclick=()=>{if(allowed()){say(b.dataset.scoutQuery,'user');respond(b.dataset.scoutQuery)}};
$('buyer-search-form').onsubmit=e=>{e.preventDefault();$('scout-search').value=$('buyer-search').value.trim();location.hash='marketplace';render()};
for(const id of ['scout-search','scout-kind','scout-currency','scout-sort'])$(id).addEventListener(id==='scout-search'?'input':'change',render);
$('scout-refresh').onclick=()=>{data=null;render()};
function route(){if(location.hash.startsWith('#marketplace'))render()}
function sync(){const was=eligible;if(was&&!allowed()){roleEpoch++;drag=null;if(desired==='open')desired='closed';persist();input.value='';$('scout-log').replaceChildren();say('Hi! I’m Sera. Tell me what you are looking for and your budget.')}apply();route()}
window.addEventListener('solva:account-changed',sync);window.addEventListener('hashchange',route);window.SolvaScout={open,render};if(desired==='open')desired='closed';sync();
})();