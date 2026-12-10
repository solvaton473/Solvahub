(function(){
'use strict';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const LIMITS={starter:3,essential:5,professional:7,enterprise:10};
const allowedTypes=['image/jpeg','image/png','image/webp'];
let generation=0,urls=[],dbPromise;
function clearURLs(){for(const url of urls)URL.revokeObjectURL(url);urls=[]}
function database(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('solvahub-private-photo-preview-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('galleries');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)}).catch(e=>{dbPromise=null;throw e});return dbPromise}
async function read(key){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('galleries','readonly'),r=tx.objectStore('galleries').get(key);r.onsuccess=()=>resolve(Array.isArray(r.result)?r.result:[]);r.onerror=()=>reject(r.error)})}
async function save(key,images){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('galleries','readwrite');if(images.length)tx.objectStore('galleries').put(images,key);else tx.objectStore('galleries').delete(key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
async function convert(file){
 if(!allowedTypes.includes(file.type)||file.size>8*1024*1024)throw Error('Choose JPG, PNG or WebP images up to 8 MB.');
 const bitmap=await createImageBitmap(file);try{
 if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40000000)throw Error('Image dimensions are too large.');
 const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height)),canvas=node('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image preview unavailable');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed')),'image/jpeg',.82));
 if(blob.size>2*1024*1024)throw Error('Compressed image exceeds 2 MB.');
 return {id:crypto.randomUUID(),name:String(file.name).slice(0,120),blob};
 }finally{bitmap.close()}
}
async function open(productId){
 const g=++generation;clearURLs();window.modal('Product photos · Private device preview','<section id="photo-preview-root"></section>');
 const root=document.getElementById('photo-preview-root'),active=()=>g===generation&&root.isConnected&&document.getElementById('modal')?.open&&window.SolvaAuth?.isMerchant();
 const status=node('p','Checking product access…');status.setAttribute('role','status');root.append(status);
 try{
 const context=await window.SolvaAuth.productPhotoContext(productId);if(!active())return;
 const limit=LIMITS[context.plan]||3,key=context.accountId+':'+productId;let images=await read(key);if(!active())return;
 root.append(node('p','Private preview stored only on this browser/device, not uploaded to SolvaHub. Cloud storage is not configured yet. Avoid using shared devices.'));
 const label=node('label','Select product pictures');label.htmlFor='product-photo-input';const picker=node('input');picker.id=label.htmlFor;picker.type='file';picker.multiple=true;picker.accept=allowedTypes.join(',');root.append(label,picker);
 const gallery=node('div');gallery.className='product-photo-grid';root.append(gallery);const actions=node('div');actions.className='quick';root.append(actions);
 const button=(text,fn)=>{const b=node('button',text);b.type='button';b.className='btn outline small';b.onclick=fn;return b};
 let busy=false;
 function render(){if(!active())return;clearURLs();gallery.replaceChildren();status.textContent=context.plan[0].toUpperCase()+context.plan.slice(1)+' · '+images.length+' / '+limit+' photos'+(images.length>limit?' · Remove extra photos to match your current plan.':'');picker.disabled=busy||images.length>=limit;for(let i=0;i<images.length;i++){const item=images[i],card=node('article');card.className='product-photo-card';const img=node('img');const url=URL.createObjectURL(item.blob);urls.push(url);img.src=url;img.alt='Product photo '+(i+1);const controls=node('div');controls.className='quick';const cover=button(i===0?'Cover photo':'Set cover',()=>mutate(list=>[list[i],...list.filter((_,k)=>k!==i)]));cover.disabled=i===0||busy;const del=button('Remove',()=>mutate(list=>list.filter((_,k)=>k!==i)));del.disabled=busy;controls.append(cover,del);card.append(img,node('small',item.name),controls);gallery.append(card)}if(!images.length)gallery.append(node('p','No product pictures selected.'))}
 async function mutate(change){if(busy||!active())return;busy=true;try{const next=change(images);await save(key,next);images=next}catch{status.textContent='Device storage could not be updated.'}finally{busy=false;render()}}
 picker.onchange=async()=>{if(busy||!active())return;const files=[...picker.files];picker.value='';if(!files.length)return;if(images.length+files.length>limit){status.textContent='Your tier permits '+limit+' photos per product. Select fewer images.';return}busy=true;picker.disabled=true;try{const next=[];for(const f of files)next.push(await convert(f));if(!active())return;const fresh=await window.SolvaAuth.productPhotoContext(productId);if(!active()||fresh.accountId!==context.accountId||fresh.limit<images.length+next.length)throw Error('Account or plan changed. Reopen the gallery.');const combined=[...images,...next];await save(key,combined);images=combined;render()}catch(e){if(active())status.textContent=e.message||'Could not prepare images.'}finally{busy=false;if(active())picker.disabled=images.length>=limit}};
 actions.append(button('Delete device preview',()=>{if(confirm('Delete all saved local photos for this product?'))mutate(()=>[])}),button('Back to products',()=>window.SolvaCommerce.open('products')));
 render();
 }catch{if(active())status.textContent='Could not verify product ownership or open device storage.'}
}
window.SolvaProductPhotos={open};
window.addEventListener('solva:account-changed',()=>{generation++;clearURLs();if(document.getElementById('photo-preview-root'))window.closeModal()});
document.getElementById('modal')?.addEventListener('close',()=>{generation++;clearURLs()});
})();