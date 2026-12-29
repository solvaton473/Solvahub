(function(){
'use strict';const config=window.SolvaAuthConfig,items=document.getElementById('catalog-items'),status=document.getElementById('catalog-status'),title=document.getElementById('catalog-title');
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
async function list(table,queries=[]){
 const url=new URL(config.endpoint+'/tablesdb/solvahub/tables/'+table+'/rows');for(const q of [...queries,{method:'limit',values:[50]}])url.searchParams.append('queries[]',JSON.stringify(q));
 const r=await fetch(url,{headers:{'X-Appwrite-Project':config.projectId},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Catalog unavailable');return (await r.json()).rows;
}
async function main(){
 const slug=new URL(location.href).searchParams.get('store');
 if(slug&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw Error('Invalid store');
 const stores=await list('public_storefronts',slug?[{method:'equal',attribute:'slug',values:[slug]}]:[]);
 if(slug){const store=stores[0];if(!store){status.textContent='Store not published or not found.';return}title.textContent=store.name;status.textContent=store.description||'Published storefront';
  const products=await list('public_products',[{method:'equal',attribute:'storefrontId',values:[store.$id]}]);
  for(const product of products){const card=node('article');card.append(node('h2',product.name),node('p',product.description||''),node('strong',product.currency+' '+(product.priceMinor/100).toFixed(2)));const a=node('a','Find in marketplace →');a.href='./?product='+encodeURIComponent(product.$id)+'#marketplace';card.append(node('p'),a);items.append(card)}
  if(!products.length)items.append(node('p','No published products.'));
  if(store.contactEmail&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(store.contactEmail)){const a=node('a','Contact this business');a.href='mailto:'+encodeURIComponent(store.contactEmail);items.after(a)}
 }else{for(const store of stores){const card=node('article'),a=node('a',store.name);a.href='?store='+encodeURIComponent(store.slug);card.append(a,node('p',store.description||''));items.append(card)}status.textContent=stores.length?'Explore published stores.':'No storefronts have been published yet.'}
}
main().catch(()=>{status.textContent='Catalog unavailable. Please try again later.'});
})();