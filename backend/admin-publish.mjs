// Deployment candidate only. Requires Appwrite Function runtime, execution access,
// verified caller JWT, server-only admin allowlist and least-privilege dynamic API key.
export default async ({req,res,error})=>{
 const json=(data,code=200)=>res.json(data,code);
 try{
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  const endpoint=process.env.APPWRITE_FUNCTION_API_ENDPOINT,project=process.env.APPWRITE_FUNCTION_PROJECT_ID,key=req.headers['x-appwrite-key'],jwt=req.headers['x-appwrite-user-jwt'];
  if(!endpoint||!project||!key||!jwt)return json({error:'Authentication required'},401);
  const allowed=(process.env.SOLVA_ADMIN_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
  async function api(path,{method='GET',data,caller=false}={}){
   const response=await fetch(endpoint.replace(/\/$/,'')+path,{method,headers:{'X-Appwrite-Project':project,...(caller?{'X-Appwrite-JWT':jwt}:{'X-Appwrite-Key':key}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,redirect:'error'});
   if(!response.ok){const e=new Error('Appwrite operation failed');e.status=response.status;throw e}
   return response.status===204?null:response.json()
  }
  const account=await api('/account',{caller:true});
  if(!allowed.includes(account.$id)||account.status===false)return json({error:'Forbidden'},403);
  const b=req.bodyJson||{},validId=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(x);
  const base='/tablesdb/solvahub/tables/';
  const rowPath=(table,id)=>base+table+'/rows/'+encodeURIComponent(id);
  const row=(table,id)=>api(rowPath(table,id));
  const list=(table)=>api(base+table+'/rows?'+new URLSearchParams({'queries[]':JSON.stringify({method:'limit',values:[50]})}));
  const owner=r=>{
   const ids=(r.$permissions||[]).map(p=>p.match(/^read\("user:([a-zA-Z0-9._-]+)"\)$/)?.[1]).filter(Boolean);
   if(ids.length!==1||r.$permissions.length!==3||!['read','update','delete'].every(k=>r.$permissions.includes(k+'("user:'+ids[0]+'")')))throw Error('Invalid draft ownership');
   return ids[0]
  };
  async function publish(table,id,data){
   // Public projection includes only explicitly selected public fields.
   try{return await api(base+table+'/rows',{method:'POST',data:{rowId:id,data,permissions:[]}})}
   catch(e){if(e.status!==409)throw e;return api(rowPath(table,id),{method:'PATCH',data:{data}})}
  }
  if(b.action==='review'){
   const table=b.table;if(!['merchants','storefronts','products','support_tickets'].includes(table))return json({error:'Unsupported review'},400);
   const result=await list(table);return json({rows:result.rows,total:result.total});
  }
  if(b.action==='publishStore'&&validId(b.id)){
   const store=await row('storefronts',b.id),merchant=await row('merchants',store.merchantId);
   if(owner(store)!==owner(merchant)||!(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(store.slug)))return json({error:'Invalid store'},400);
   const data={name:store.name,slug:store.slug,description:store.description||'',theme:['navy','gold','light'].includes(store.theme)?store.theme:'navy'};
   // Contact email stays private unless a later explicit public-consent workflow supplies it.
   await publish('public_storefronts',store.$id,data);return json({published:true,id:store.$id});
  }
  if(b.action==='publishProduct'&&validId(b.id)){
   const product=await row('products',b.id),store=await row('storefronts',product.storefrontId),merchant=await row('merchants',store.merchantId);
   if(owner(product)!==owner(store)||owner(store)!==owner(merchant)||!Number.isInteger(product.priceMinor)||product.priceMinor<0||product.priceMinor>100000000)return json({error:'Invalid product'},400);
   await row('public_storefronts',store.$id);
   await publish('public_products',product.$id,{storefrontId:store.$id,name:product.name,description:product.description||'',kind:product.kind,currency:product.currency,priceMinor:product.priceMinor});
   return json({published:true,id:product.$id});
  }
  return json({error:'Unsupported action'},400);
 }catch(e){error('Admin operation failed');return json({error:'Operation not confirmed'},e.status===401?401:e.status===403?403:500)}
};