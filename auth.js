(function(){
'use strict';
const config=window.SolvaAuthConfig||{}, callbackPage=!!document.getElementById('auth-callback-status'), pendingKey='solvahub.oauth.pending.v1', sdk='https://cdn.jsdelivr.net/npm/appwrite@29.0.0';
let accountPromise=null,client=null,user=null,cloudProfile=null,profileError='',profileSaving=false,busy=false,notice='',checked=false,avatarObjectURL='',avatarGeneration=0,modeSaving=false,entitlement={tier:'basic',credits:0},entitlementChecked=false;
const el=id=>document.getElementById(id);
const callbackURL=new URL('auth-callback.html',location.href);
const homeURL=new URL('./',location.href);
homeURL.hash='home';
function enabled(provider){return !!config.providers?.[provider]&&configured()}
function configured(){try{let u=new URL(config.endpoint);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.replace(/\/$/,'')==='/v1'&&typeof config.projectId==='string'&&config.projectId.length>0}catch{return false}}
function account(){if(!configured())return Promise.reject(Error('Not configured'));if(!accountPromise){accountPromise=new Promise((resolve,reject)=>{let script=document.createElement('script');script.src=sdk;script.async=true;script.referrerPolicy='no-referrer';script.onload=()=>{try{client=new Appwrite.Client().setEndpoint(config.endpoint).setProject(config.projectId);resolve(new Appwrite.Account(client))}catch(e){reject(e)}};script.onerror=()=>reject(Error('Authentication library unavailable'));document.head.append(script)}).catch(e=>{accountPromise=null;throw e})}return accountPromise}
const profileLocation={databaseId:'solvahub',tableId:'profiles'},workspaceLocation={databaseId:'solvahub',tableId:'workspace_drafts'};
function displayName(){return cloudProfile?.displayName||(typeof user?.name==='string'&&user.name.trim())||'SolvaHub member'}
function db(){return new Appwrite.TablesDB(client)}
function ownerPermissions(id){return [Appwrite.Permission.read(Appwrite.Role.user(id)),Appwrite.Permission.update(Appwrite.Role.user(id)),Appwrite.Permission.delete(Appwrite.Role.user(id))]}
function owned(row,id){return ownerPermissions(id).every(p=>row.$permissions?.includes(p))&&row.$permissions.length===3}
function mode(){return user&&checked&&user.prefs?.solvahubMode==='merchant'?'merchant':'buyer'}
function isMerchant(){return !!user&&checked&&mode()==='merchant'}
async function setMode(next){if(!user||!checked||busy||modeSaving||profileSaving||!['buyer','merchant'].includes(next))return;const id=user.$id;modeSaving=true;buttonState();try{const a=await account(),prefs=await a.getPrefs();if(user?.$id!==id)throw Error('Account changed');const updated=await a.updatePrefs({prefs:{...prefs,solvahubMode:next}});if(user?.$id!==id)return;user=updated;message('Switched to '+next+' mode.');render();notify();if(typeof window.closeModal==='function')window.closeModal();if(typeof window.go==='function')window.go(next==='merchant'?'dashboard':'marketplace');else location.hash=next==='merchant'?'dashboard':'marketplace'}catch(e){message('Could not switch account mode. Please try again.')}finally{modeSaving=false;buttonState()}}
async function loadEntitlement(){const id=user?.$id;entitlement={tier:'basic',credits:0};entitlementChecked=false;if(!id)return;try{const read=async tableId=>{try{return await db().getRow({databaseId:'solvahub',tableId,rowId:id})}catch(e){if(Number(e?.code)===404)return null;throw e}};const [m,w]=await Promise.all([read('buyer_memberships'),read('ai_wallets')]);if(user?.$id!==id)return;const valid=m?.status==='active'&&['gold','platinum','diamond'].includes(m.tier)&&Date.parse(m.validUntil)>Date.now();entitlement={tier:valid?m.tier:'basic',credits:Number.isSafeInteger(w?.balance)&&w.balance>0?w.balance:0,validUntil:valid?m.validUntil:null};entitlementChecked=true}catch{if(user?.$id===id){entitlement={tier:'basic',credits:0};entitlementChecked=false}}}
function getEntitlement(){return user&&checked&&entitlementChecked?{...entitlement}:{tier:'basic',credits:0}}
function canScout(){return !!user&&checked&&!isMerchant()&&['platinum','diamond'].includes(getEntitlement().tier)&&Date.parse(getEntitlement().validUntil)>Date.now()}
function canSolvaAI(){return isMerchant()&&getEntitlement().credits>0}
function notify(){window.dispatchEvent(new CustomEvent('solva:account-changed',{detail:{signedIn:!!user,name:user?displayName():null,profileReady:!!cloudProfile,mode:mode(),merchant:isMerchant(),entitlement:getEntitlement(),scout:canScout(),solvaai:canSolvaAI()}}))}
async function loadProfile(){
 const id=user?.$id;cloudProfile=null;profileError='';if(!id)return;
 try{
   let row;
   try{row=await db().getRow({...profileLocation,rowId:id})}
   catch(e){if(Number(e?.code)!==404)throw e;
     try{row=await db().createRow({...profileLocation,rowId:id,data:{displayName:displayName().slice(0,100),onboardingComplete:false},permissions:ownerPermissions(id)})}
     catch(createError){if(Number(createError?.code)!==409)throw createError;row=await db().getRow({...profileLocation,rowId:id})}
   }
   if(!owned(row,id))throw Error('Invalid profile permissions');
   if(user?.$id===id)cloudProfile=row;
 }catch(e){if(user?.$id===id)profileError='Cloud profile unavailable. Your Google account remains signed in.'}
}
function renderProfile(){
 const form=el('solva-profile-form');if(!form)return;
 form.hidden=!cloudProfile;el('solva-photo-form').hidden=!cloudProfile;
 el('solva-profile-status').textContent=profileError||(!cloudProfile?'Profile is loading…':'Private cloud profile');
 if(!cloudProfile)return;
 for(const key of ['displayName','businessName','bio','country']){const field=form.elements.namedItem(key);field.value=cloudProfile[key]||'';}
 form.elements.namedItem('onboardingComplete').checked=!!cloudProfile.onboardingComplete;
 form.querySelector('button').disabled=profileSaving;
}
async function saveProfile(e){
 e.preventDefault();if(!user||!cloudProfile||profileSaving||busy)return;
 const form=e.currentTarget,id=user.$id,rowId=cloudProfile.$id;
 const data={};for(const key of ['displayName','businessName','bio','country'])data[key]=form.elements.namedItem(key).value.trim();
 data.onboardingComplete=form.elements.namedItem('onboardingComplete').checked;
 if(!data.displayName){el('solva-profile-status').textContent='Please enter a display name.';return}
 profileSaving=true;form.querySelector('button').disabled=true;
 el('solva-profile-status').textContent='Saving…';
 try{const row=await db().updateRow({...profileLocation,rowId,data});if(user?.$id!==id)return;cloudProfile=row;profileError='';notify();render();if(el('solva-profile-status'))el('solva-profile-status').textContent='Profile saved to your private cloud workspace.'}
 catch(e){if(user?.$id===id&&el('solva-profile-status'))el('solva-profile-status').textContent='Save failed. Your changes have not been confirmed.'}
 finally{profileSaving=false;if(el('solva-profile-form'))el('solva-profile-form').querySelector('button').disabled=false}
}
function initials(){return displayName().split(/\s+/u).slice(0,2).map(part=>Array.from(part)[0]||'').join('').toLocaleUpperCase()||'SH'}
function photoURL(){if(!user?.$id)return '';if(avatarObjectURL)return avatarObjectURL;try{const client=new Appwrite.Client().setEndpoint(config.endpoint).setProject(config.projectId);return new Appwrite.Avatars(client).getPhoto({userId:user.$id,width:128,height:128,output:'png',rating:'g'})}catch{return ''}}
function clearPhoto(){avatarGeneration++;if(avatarObjectURL)URL.revokeObjectURL(avatarObjectURL);avatarObjectURL=''}
const imageBucket='profile-images';
const safeFileId=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(v);
function storage(){return new Appwrite.Storage(client)}
async function refreshPhoto(){
 clearPhoto();const generation=avatarGeneration,id=user?.$id,fileId=cloudProfile?.avatarUrl;
 if(!id||!safeFileId(fileId))return;
 try{
  const file=await storage().getFile({bucketId:imageBucket,fileId});
  if(!owned(file,id)||!['image/jpeg','image/png','image/webp'].includes(file.mimeType))return;
  // SDK handles authentication including the browser fallback session.
  const jwt=await (await account()).createJWT();
  const url=new URL(config.endpoint+'/storage/buckets/'+imageBucket+'/files/'+encodeURIComponent(fileId)+'/view');
  const response=await fetch(url,{headers:{'X-Appwrite-Project':config.projectId,'X-Appwrite-JWT':jwt.jwt},cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Image unavailable');
  const blob=await response.blob();
  if(!['image/jpeg','image/png','image/webp'].includes(blob.type)||blob.size>2097152)throw Error('Invalid image');
  if(generation===avatarGeneration&&user?.$id===id){avatarObjectURL=URL.createObjectURL(blob);updateNav();setAvatar('solva-dialog-photo','solva-dialog-initials')}
 }catch{}
}
async function uploadPhoto(e){
 e.preventDefault();if(!user||!cloudProfile||profileSaving||busy)return;
 const file=el('solva-photo-input')?.files?.[0],id=user.$id,rowId=cloudProfile.$id,status=el('solva-photo-status');
 if(!file||file.size>2097152||!['image/jpeg','image/png','image/webp'].includes(file.type)||!/\.(jpe?g|png|webp)$/i.test(file.name)){status.textContent='Choose a JPG, PNG or WebP image no larger than 2 MB.';return}
 profileSaving=true;buttonState();const submit=e.currentTarget.querySelector('button');submit.disabled=true;status.textContent='Uploading private image…';
 let uploaded=null,saved=false;
 try{
  uploaded=await storage().createFile({bucketId:imageBucket,fileId:Appwrite.ID.unique(),file,permissions:ownerPermissions(id)});
  if(user?.$id!==id)throw Error('Account changed');
  const row=await db().updateRow({...profileLocation,rowId,data:{avatarUrl:uploaded.$id}});
  saved=true;cloudProfile=row;await refreshPhoto();
  if(el('solva-photo-status'))el('solva-photo-status').textContent='Image saved.';
 }catch(err){
  // Do not delete an upload after an ambiguous database response; a committed row could reference it.
  if(el('solva-photo-status'))el('solva-photo-status').textContent='Upload or profile update could not be confirmed. Reopen your profile to check.';
 }finally{profileSaving=false;buttonState();submit.disabled=false}
}
function setAvatar(imageId,initialsId){const img=el(imageId),fallback=el(initialsId);if(!img||!fallback)return;fallback.textContent=user?initials():'SH';const url=photoURL();if(!url){img.hidden=true;img.removeAttribute('src');delete img.dataset.photo;return}if(img.dataset.photo===url)return;img.hidden=true;img.dataset.photo=url;img.onload=()=>{if(img.dataset.photo===url&&user)img.hidden=false};img.onerror=()=>{if(img.dataset.photo===url)img.hidden=true};img.src=url}
function updateNav(){const signedIn=!!user;for(const item of document.querySelectorAll('[data-merchant-only]'))if(item.id!=='solva-float'&&item.id!=='solva-show')item.hidden=!isMerchant();for(const item of document.querySelectorAll('[data-buyer-only]'))item.hidden=isMerchant();document.documentElement.dataset.solvaMode=isMerchant()?'merchant':'buyer';document.documentElement.dataset.scoutAccess=canScout()?'yes':'no';document.documentElement.dataset.solvaaiAccess=canSolvaAI()?'yes':'no';const modeLabel=el('solva-nav-mode');if(modeLabel)modeLabel.textContent=signedIn?(mode()==='merchant'?'Merchant':'Buyer'):'';for(const b of document.querySelectorAll('[data-action="signin"],[data-action="start"]'))b.hidden=signedIn||!checked;const chip=el('solva-user-chip');if(chip){chip.hidden=!signedIn;const name=el('solva-nav-name');name.textContent=signedIn?displayName():'';chip.setAttribute('aria-label',signedIn?'Open account for '+displayName():'Open your account');chip.title=signedIn?displayName():'';setAvatar('solva-nav-photo','solva-nav-initials')}}
function message(text){notice=text;let e=el('solva-auth-status');if(e)e.textContent=text}
function buttonState(){for(let b of document.querySelectorAll('[data-solva-provider]'))b.disabled=busy||!checked||!!user||!enabled(b.dataset.solvaProvider);let out=el('solva-auth-signout');if(out)out.disabled=busy||profileSaving||modeSaving||!user;for(const b of document.querySelectorAll('[data-switch-mode]'))b.disabled=busy||profileSaving||modeSaving||!checked||!user||b.dataset.switchMode===mode()}
function render(){updateNav();if(!el('solva-auth-panel'))return;
let name=el('solva-auth-name'),email=el('solva-auth-email'),profile=el('solva-auth-profile'),providers=el('solva-auth-providers');profile.hidden=!user;providers.hidden=!!user;el('solva-current-mode').textContent=user?(mode()==='merchant'?'Merchant mode':'Buyer mode'):'';name.textContent=user?displayName():'';email.textContent=user?.email||'';setAvatar('solva-dialog-photo','solva-dialog-initials');el('solva-auth-intro').hidden=!!user;el('solva-auth-guest').hidden=!!user;el('modalTitle').textContent=user?'My account':'Welcome to SolvaHub';el('solva-auth-status').textContent=notice||(!checked?'Checking session…':!configured()?'Social sign-in is awaiting configuration. You can still explore as a guest.':(!enabled('google')?'Social sign-in is not enabled yet.':(user?'Signed in with Google.':'Choose Buyer or Merchant, then continue with Google.')));for(let p of ['google']){let e=el('solva-auth-'+p+'-state');e.textContent=enabled(p)?'':' · Coming soon'}buttonState();updateNav();renderProfile()}
function open(){
  if(typeof window.modal!=='function')return;
  window.modal('Welcome to SolvaHub',`<div id="solva-auth-panel" class="solva-auth-panel"><p id="solva-auth-intro">Sign in with your existing account. SolvaHub never asks for your Google password.</p><div id="solva-auth-providers"><fieldset class="formgroup" style="border:1px solid #dce5ef;border-radius:10px;padding:12px"><legend>Continue as</legend><label style="display:block"><input type="radio" name="solva-login-mode" value="buyer" checked> Buyer — explore and shop</label><label style="display:block"><input type="radio" name="solva-login-mode" value="merchant"> Merchant — manage your business</label><p class="fine">One Google account works in both modes. Switch anytime from your profile.</p></fieldset><button type="button" class="solva-auth-provider google" data-solva-provider="google" disabled><svg viewBox="0 0 48 48" width="21" height="21" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.5 9.5 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.5l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.5H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.8a12 12 0 0 1 0-7.6v-5.3H5.8a20 20 0 0 0 0 18.2z"/><path fill="#EA4335" d="M24 11.7c3 0 5.6 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 14.9l6.8 5.3c1.6-4.9 6.1-8.5 11.4-8.5z"/></svg><span>Sign in with Google<small id="solva-auth-google-state"></small></span></button></div><div id="solva-auth-profile" hidden><div class="solva-profile-row"><span class="solva-user-avatar" aria-hidden="true"><span id="solva-dialog-initials">SH</span><img id="solva-dialog-photo" alt="" width="64" height="64" referrerpolicy="no-referrer" hidden></span><div><strong id="solva-auth-name"></strong><div id="solva-auth-email"></div><div id="solva-current-mode" style="font-weight:700"></div></div></div><div class="quick"><button type="button" class="btn outline small" data-switch-mode="buyer">Switch to Buyer</button><button type="button" class="btn outline small" data-switch-mode="merchant">Switch to Merchant</button></div><p id="solva-profile-status" role="status" aria-live="polite"></p><form id="solva-profile-form" hidden><div class="formgroup"><label for="profile-display-name">Display name</label><input id="profile-display-name" name="displayName" required maxlength="100"></div><div class="formgroup"><label for="profile-business">Business name</label><input id="profile-business" name="businessName" maxlength="150"></div><div class="formgroup"><label for="profile-country">Country</label><input id="profile-country" name="country" maxlength="100"></div><div class="formgroup"><label for="profile-bio">Biography</label><textarea id="profile-bio" name="bio" maxlength="2000" rows="3"></textarea></div><label><input type="checkbox" name="onboardingComplete"> Mark profile setup complete</label><button type="submit" class="btn primary">Save profile</button></form><form id="solva-photo-form" hidden><div class="formgroup"><label for="solva-photo-input">Private profile photo (2 MB max)</label><input id="solva-photo-input" type="file" accept="image/jpeg,image/png,image/webp" required></div><button type="submit" class="btn outline">Upload photo</button><p id="solva-photo-status" role="status"></p></form><button type="button" class="btn outline" id="solva-auth-signout">Sign out</button></div><p id="solva-auth-status" role="status" aria-live="polite"></p><div class="solva-auth-divider"></div><button type="button" class="btn ghost" id="solva-auth-guest" data-action="guest">Explore as guest</button><p class="solva-auth-foot">Cloud profile and private drafts use Appwrite. The original demo tools still use shared browser data. Do not enter confidential information in demo tools.</p></div>`);
  for(let b of document.querySelectorAll('[data-solva-provider]'))b.onclick=()=>begin(b.dataset.solvaProvider);for(const b of document.querySelectorAll('[data-switch-mode]'))b.onclick=()=>setMode(b.dataset.switchMode);
  el('solva-auth-signout').onclick=signOut;el('solva-profile-form').onsubmit=saveProfile;el('solva-photo-form').onsubmit=uploadPhoto;
  render();
}
async function refresh(){checked=false;render();if(!configured()){checked=true;user=null;render();return}try{user=await (await account()).get();notice='';await loadProfile();await loadEntitlement();await refreshPhoto()}catch(e){user=null;cloudProfile=null;entitlement={tier:'basic',credits:0};entitlementChecked=false;clearPhoto();notice=Number(e?.code)===401?'':'Could not verify your account session. Please try again.'}finally{checked=true;updateNav();render();notify()}}
async function begin(provider){if(busy||user||!checked||provider!=='google'||!enabled(provider))return;busy=true;message('Opening secure '+provider+' sign-in…');buttonState();try{const a=await account(),nonce=crypto.randomUUID(),ok=new URL(callbackURL),fail=new URL(callbackURL),selected=document.querySelector('input[name="solva-login-mode"]:checked')?.value==='merchant'?'merchant':'buyer';fail.searchParams.set('failed','1');sessionStorage.setItem(pendingKey,JSON.stringify({nonce,created:Date.now(),provider,mode:selected}));a.createOAuth2Token({provider,success:ok.href,failure:fail.href,state:nonce})}catch(e){try{sessionStorage.removeItem(pendingKey)}catch{}message('Unable to start sign-in. Please try again or continue as a guest.');busy=false;buttonState()}}
async function signOut(){if(!user||busy||profileSaving||modeSaving)return;busy=true;buttonState();try{await (await account()).deleteSession({sessionId:'current'});user=null;cloudProfile=null;entitlement={tier:'basic',credits:0};entitlementChecked=false;clearPhoto();profileError='';message('You have signed out.');updateNav();render();notify()}catch(e){message('Sign-out could not be confirmed. Try again.')}finally{busy=false;buttonState()}}
async function callback(){const q=new URL(location.href).searchParams,flow=q.get('state'),id=q.get('tokenId')||q.get('userId'),secret=q.get('secret'),failed=q.has('failed');history.replaceState(null,'',callbackURL.pathname);const output=el('auth-callback-status');let pending;try{pending=JSON.parse(sessionStorage.getItem(pendingKey)||'null');sessionStorage.removeItem(pendingKey)}catch{}if(!pending||!flow||pending.nonce!==flow||!Number.isFinite(pending.created)||Date.now()-pending.created>15*60*1000||!enabled(pending.provider)||failed||!id||!secret){output.textContent='Sign-in could not be completed or was cancelled. Return to SolvaHub and try again.';return}try{let a=await account();await a.createSession({userId:id,secret});await a.get();let selected=pending.mode==='merchant'?'merchant':'buyer',saved=false;try{const prefs=await a.getPrefs();await a.updatePrefs({prefs:{...prefs,solvahubMode:selected}});saved=true}catch{}location.replace(new URL('./?auth=success'+(saved?'':'&modeError=1')+'#'+(saved&&selected==='merchant'?'dashboard':'marketplace'),callbackURL).href)}catch(e){output.textContent='Your session could not be verified. Return to SolvaHub and try again.'}}
if(callbackPage){callback();return}
async function workspace(operation,input={}){
 const id=user?.$id;if(!id||!checked||busy||!isMerchant())throw Error('Switch to Merchant mode first');
 let result;
 if(operation==='list'){
  const rows=[];let cursor=null;
  do{const queries=[Appwrite.Query.limit(50),Appwrite.Query.orderAsc('$id')];if(cursor)queries.push(Appwrite.Query.cursorAfter(cursor));
   const page=await db().listRows({...workspaceLocation,queries});rows.push(...page.rows.filter(row=>owned(row,id)));cursor=page.rows.length===50?page.rows.at(-1).$id:null;
   if(user?.$id!==id)throw Error('Account changed');
  }while(cursor&&rows.length<500);
  result=rows;
 }else if(operation==='create'||operation==='update'){
  const data={kind:input.kind,title:String(input.title||'').trim(),content:String(input.content||'')};
  if(!['product','website','app','settings'].includes(data.kind)||!data.title||data.title.length>150||data.content.length>12000)throw Error('Check draft fields');
  if(operation==='create')result=await db().createRow({...workspaceLocation,rowId:Appwrite.ID.unique(),data,permissions:ownerPermissions(id)});
  else{const row=await db().getRow({...workspaceLocation,rowId:input.id});if(!owned(row,id))throw Error('Access denied');result=await db().updateRow({...workspaceLocation,rowId:input.id,data})}
 }else if(operation==='delete'){const row=await db().getRow({...workspaceLocation,rowId:input.id});if(!owned(row,id))throw Error('Access denied');await db().deleteRow({...workspaceLocation,rowId:input.id});result=true}
 else throw Error('Unknown operation');
 if(user?.$id!==id)throw Error('Account changed');return result;
}
const serviceTrades=["Plumbing","Electrical","Carpentry","Masonry and construction","Painting","AC and refrigeration","Appliance repair","Cleaning","Landscaping","Mechanics and automotive","IT and networking","Other"],serviceAreas=["St. George","St. David","St. Andrew","St. Patrick","St. Mark","St. John","Carriacou","Petite Martinique","Islandwide"];
const commerceTables=['service_provider_drafts','public_service_providers','merchants','storefronts','products','support_tickets','conversations','notifications','messages','public_storefronts','public_products'];
async function commerce(table,operation,input={}){
 if(!commerceTables.includes(table))throw Error('Invalid table');
 const publicTable=table.startsWith('public_'),id=user?.$id;
 if(!publicTable&&(!id||!checked||busy))throw Error('Sign in first');if(['merchants','storefronts','products','service_provider_drafts'].includes(table)&&!isMerchant())throw Error('Switch to Merchant mode first');
 const location={databaseId:'solvahub',tableId:table};
 const service=publicTable?new Appwrite.TablesDB((await account(),client)):db();
 const assertAccount=()=>{if(!publicTable&&(user?.$id!==id||!checked||(table==='service_provider_drafts'&&!isMerchant())))throw Error('Account changed')};
 assertAccount();
 if(operation==='list'){
  const rows=[];let cursor;
  do{const queries=[Appwrite.Query.limit(50)];if(cursor)queries.push(Appwrite.Query.cursorAfter(cursor));const page=await service.listRows({...location,queries});assertAccount();rows.push(...page.rows.filter(r=>publicTable||(table==='notifications'||table==='messages'?r.$permissions?.includes(Appwrite.Permission.read(Appwrite.Role.user(id))):owned(r,id))));cursor=page.rows.length===50?page.rows.at(-1).$id:null}while(cursor&&rows.length<250);
  return rows;
 }
 if(publicTable||table==='notifications'||table==='messages')throw Error('Read only');
 const clean=(v,n,required=true)=>{const x=String(v??'').trim();if((required&&!x)||x.length>n)throw Error('Check required fields and lengths');return x};
 const pick=(v,values)=>{if(!values.includes(v))throw Error('Invalid option');return v};
 const parent=async(t,key)=>{if(!safeFileId(key))throw Error('Invalid parent');const r=await service.getRow({databaseId:'solvahub',tableId:t,rowId:key});if(!owned(r,id))throw Error('Access denied');assertAccount();return key};
 let data;
 if(operation==='create'||operation==='update'){
  const d=input.data||{};
  if(table==='merchants')data={businessName:clean(d.businessName,150),country:clean(d.country,100),category:clean(d.category,100,false),description:clean(d.description,4000,false),contactEmail:clean(d.contactEmail,254,false)};
  if(table==='storefronts'){const slug=clean(d.slug,80).toLowerCase();if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw Error('Use letters, numbers and hyphens for the slug');data={merchantId:await parent('merchants',d.merchantId),name:clean(d.name,150),slug,description:clean(d.description,4000,false),theme:pick(d.theme,['navy','gold','light'])}}
  if(table==='products'){const price=String(d.price??'').trim();if(!/^\d{1,7}(\.\d{1,2})?$/.test(price))throw Error('Enter a valid price');const priceMinor=Math.round(Number(price)*100);if(priceMinor>100000000)throw Error('Price limit exceeded');data={storefrontId:await parent('storefronts',d.storefrontId),name:clean(d.name,150),description:clean(d.description,4000,false),kind:pick(d.kind,['digital','service','physical','membership']),currency:pick(d.currency,['XCD','USD']),priceMinor}}
  if(table==='service_provider_drafts'){
   const email=clean(d.contactEmail,254,false),phone=clean(d.phone,30,false);
   if(email&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))throw Error('Enter a valid business email');
   if(phone&&(!/^\+?[\d ()-]+$/.test(phone)||phone.replace(/\D/g,'').length<7||phone.replace(/\D/g,'').length>15))throw Error('Enter a valid business telephone');
   if(!email&&!phone)throw Error('Provide at least one public business contact');
   data={businessName:clean(d.businessName,150),trade:pick(d.trade,serviceTrades),area:pick(d.area,serviceAreas),description:clean(d.description,2000),contactEmail:email,phone,pricingNote:clean(d.pricingNote,150,false),publicationConsent:pick(d.publicationConsent,['no','yes'])};
  }
  if(table==='support_tickets')data={subject:clean(d.subject,150),message:clean(d.message,4000),category:pick(d.category,['support','product','account','report'])};
  if(table==='conversations')data={title:clean(d.title,150)};
 }
 assertAccount();
 if(operation==='create'){const row=await service.createRow({...location,rowId:Appwrite.ID.unique(),data,permissions:ownerPermissions(id)});assertAccount();return row}
 if(operation==='update'||operation==='delete'){
  const rowId=input.id;if(!safeFileId(rowId))throw Error('Invalid record');
  const row=await service.getRow({...location,rowId});if(!owned(row,id))throw Error('Access denied');assertAccount();
  if(operation==='delete'&&['merchants','storefronts'].includes(table))throw Error('Parent deletion requires backend reconciliation');
  // Avoid leaving a live product or a provider's contact information after removing a draft.
  if((operation==='delete'&&table==='products')||(table==='service_provider_drafts'&&(operation==='delete'||data.publicationConsent!=='yes'))){
   const publicId=table==='products'?'public_products':'public_service_providers';
   let published;
   try{published=await service.getRow({...location,tableId:publicId,rowId})}catch(e){if(e.code!==404)throw e}
   assertAccount();
   if(published)await market({action:'withdraw',table,id:rowId});
   assertAccount();
  }
  const result=operation==='update'?await service.updateRow({...location,rowId,data}):await service.deleteRow({...location,rowId});assertAccount();return result
 }
 throw Error('Unsupported operation')
}
async function productPhotoContext(productId){
 if(!isMerchant()||!checked||!user?.$id||!safeFileId(productId))throw Error('Merchant sign-in required');
 const id=user.$id,service=db();
 const product=await service.getRow({databaseId:'solvahub',tableId:'products',rowId:productId});
 if(!owned(product,id)||user?.$id!==id||!isMerchant())throw Error('Access denied');
 let plan='starter';
 try{const row=await service.getRow({databaseId:'solvahub',tableId:'merchant_plans',rowId:id});if(row.status==='active'&&['essential','professional','enterprise'].includes(row.tier)&&Date.parse(row.validUntil)>Date.now())plan=row.tier}catch{}
 if(user?.$id!==id||!isMerchant())throw Error('Account changed');
 return {accountId:id,productId,plan,limit:{starter:3,essential:5,professional:7,enterprise:10}[plan]};
}
async function market(data){
 const id=user?.$id;
 if(!id||!checked||busy)throw Error('Sign in first');
 let result;
 try{
  const execution=await new Appwrite.Functions(client).createExecution({functionId:'solva-market',body:JSON.stringify(data),async:false,method:'POST',headers:{'content-type':'application/json'}});
  result=JSON.parse(execution.responseBody);
  if(!result||execution.responseStatusCode>=400&&!result.error)throw Error();
 }catch{throw Error('Marketplace unavailable. Check your inbox before retrying.')}
 if(user?.$id!==id||!checked)throw Error('Account changed');
 if(result.error)throw Error(result.error);
 return result;
}
window.SolvaAuth={market,open,refresh,productPhotoContext,getDisplayName:()=>user?displayName():null,isMerchant,isChecked:()=>checked,getMode:mode,getEntitlement,canScout,canSolvaAI,workspace,commerce};
const params=new URL(location.href);
if(params.searchParams.get('auth')==='success'){const modeError=params.searchParams.has('modeError');params.searchParams.delete('modeError');params.searchParams.delete('auth');history.replaceState(null,'',params.pathname+params.search+params.hash);refresh().then(()=>{open();if(user){message(modeError?'Signed in. Your mode preference could not be saved; choose a mode in your account.':'Signed in successfully.')}else{message('Sign-in could not be verified. Please try again.')}})}else refresh();
})();
