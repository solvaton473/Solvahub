(function(){
'use strict';
const $=id=>document.getElementById(id),node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const trades=["Plumbing","Electrical","Carpentry","Masonry and construction","Painting","AC and refrigeration","Appliance repair","Cleaning","Landscaping","Mechanics and automotive","IT and networking","Other"];
const areas=["St. George","St. David","St. Andrew","St. Patrick","St. Mark","St. John","Carriacou","Petite Martinique","Islandwide"];
const icons=['🔧','⚡','🪚','🧱','🎨','❄','🛠','🧹','🌿','🚗','💻','＋'];
let providers=[],loaded=false,loading=null,version=0,limited=false;
const trade=$('service-trade'),area=$('service-area'),search=$('service-search'),grid=$('service-results'),status=$('service-status');
for(const [el,opts] of [[trade,trades],[area,areas]])for(const v of opts){const o=node('option',v);o.value=v;el.append(o)}
const chips=$('service-categories');for(let i=0;i<trades.length;i++){const b=node('button');b.type='button';b.className='service-category';b.append(node('span',icons[i]),node('strong',trades[i]));b.onclick=()=>{trade.value=trades[i];render();grid.scrollIntoView({behavior:'smooth',block:'nearest'})};chips.append(b)}
function norm(s){return String(s||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'')}
function matches(p,q,t,a){return (!t||p.trade===t)&&(!a||p.area===a||p.area==='Islandwide')&&(!q||q.split(/\s+/).every(w=>norm([p.businessName,p.description,p.trade,p.area].join(' ')).includes(w)))}
function valid(p){return typeof p.businessName==='string'&&p.businessName.length>0&&trades.includes(p.trade)&&areas.includes(p.area)&&typeof p.description==='string'}
function card(p){
 const art=node('article');art.className='service-card';
 const top=node('div');top.className='service-card-top';top.append(node('span',icons[trades.indexOf(p.trade)]||'🛠'),node('small',p.trade));
 const heading=node('h3',p.businessName),loc=node('p','Service area: '+p.area),desc=node('p',p.description),pricing=node('p',p.pricingNote||'Ask provider for a quote');
 desc.className='service-description';pricing.className='service-price';
 art.append(top,heading,loc,desc,pricing);
 const actions=node('div');actions.className='quick';
 if(typeof p.phone==='string'&&/^\+?[\d ()-]+$/.test(p.phone)&&p.phone.replace(/\D/g,'').length>=7&&p.phone.replace(/\D/g,'').length<=15){const a=node('a','Call provider');a.className='btn primary small';a.href='tel:'+p.phone.replace(/[ ()-]/g,'');actions.append(a)}
 if(typeof p.contactEmail==='string'&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(p.contactEmail)){const a=node('a','Request a quote');a.className='btn outline small';a.href='mailto:'+encodeURIComponent(p.contactEmail)+'?subject='+encodeURIComponent('SolvaHub service inquiry');actions.append(a)}
 if(!actions.children.length)actions.append(node('p','No valid public contact supplied.'));
 const chat=node('button','Message provider');chat.type='button';chat.className='btn outline small';chat.onclick=()=>SolvaMarket.start('service_provider_drafts',p);actions.append(chat);
 art.append(actions,node('small','Published listing · credentials not independently verified'));return art
}
function render(){
 if(!loaded)return;
 const filtered=providers.filter(p=>matches(p,norm(search.value.trim()),trade.value,area.value));
 grid.replaceChildren(...filtered.map(card));status.textContent=filtered.length?filtered.length+' published service provider(s).':'No published providers match yet. Try another category or check back when listings are approved.';
 if(limited)status.textContent+=' Showing up to 500 listings.';
 for(const [i,b] of [...chips.children].entries())b.setAttribute('aria-pressed',String(trade.value===trades[i]));
}
async function load(force=false){
 if(loading)return loading;if(loaded&&!force){render();return}
 const v=++version;status.textContent='Loading published providers…';
 loading=(async()=>{try{
 const config=window.SolvaAuthConfig;if(!config?.endpoint||!config?.projectId)throw Error('Directory not configured');
 const rows=[];let cursor=null;
 do{const url=new URL(config.endpoint.replace(/\/$/,'')+'/tablesdb/solvahub/tables/public_service_providers/rows');for(const q of [{method:'limit',values:[50]},...(cursor?[{method:'cursorAfter',values:[cursor]}]:[])])url.searchParams.append('queries[]',JSON.stringify(q));const r=await fetch(url,{headers:{'X-Appwrite-Project':config.projectId},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Directory unavailable');const data=await r.json();if(!Array.isArray(data.rows))throw Error('Invalid directory');rows.push(...data.rows);cursor=data.rows.length===50?data.rows.at(-1).$id:null}while(cursor&&rows.length<500);
 if(v!==version)return;limited=!!cursor;providers=rows.filter(valid);loaded=true;render();
 }catch{if(v===version){loaded=false;providers=[];grid.replaceChildren();status.textContent='The service directory could not be loaded. Please select Refresh.'}}finally{loading=null}})();return loading
}
function register(){if(window.SolvaAuth?.isMerchant())window.SolvaCommerce?.open('service_provider_drafts');else window.SolvaAuth?.open()}
for(const b of document.querySelectorAll('[data-service-register]'))b.onclick=register;
search.addEventListener('input',render);trade.addEventListener('change',render);area.addEventListener('change',render);
$('service-refresh').onclick=()=>load(true);$('service-reset').onclick=()=>{search.value='';trade.value='';area.value='';render()};
window.SolvaServices={load,register};
if(location.hash.split('?')[0]==='#services')load();
})();