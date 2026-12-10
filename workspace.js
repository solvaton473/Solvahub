(function(){
'use strict';
let generation=0,rows=[],editing=null;
const el=id=>document.getElementById(id);
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const auth=()=>window.SolvaAuth;
function status(text){if(el('cloud-workspace-status'))el('cloud-workspace-status').textContent=text}
function clear(){generation++;rows=[];editing=null;el('cloud-workspace-list')?.replaceChildren();el('cloud-workspace-form')?.reset()}
function render(){
 const list=el('cloud-workspace-list');if(!list)return;list.replaceChildren();
 if(!rows.length){list.append(node('p','No cloud drafts yet. Create your first draft.'));return}
 for(const row of rows){
  const item=node('div');item.className='record';const info=node('div');info.append(node('strong',row.title),node('p',row.kind));item.append(info);
  const buttons=node('div');buttons.className='quick';const edit=node('button','Edit');edit.type='button';edit.className='btn outline small';
  edit.onclick=()=>{editing=row.$id;const form=el('cloud-workspace-form');form.elements.namedItem('kind').value=row.kind;form.elements.namedItem('title').value=row.title;form.elements.namedItem('content').value=row.content||'';status('Editing private draft');form.elements.namedItem('title').focus()};
  const remove=node('button','Delete');remove.type='button';remove.className='btn outline small';
  remove.onclick=async()=>{if(!window.confirm('Delete this private draft?'))return;const g=generation;remove.disabled=true;try{await auth().workspace('delete',{id:row.$id});if(g===generation){if(editing===row.$id){editing=null;el('cloud-workspace-form').reset()}await load()}}catch{if(g===generation)status('Delete could not be confirmed.')}finally{remove.disabled=false}};
  buttons.append(edit,remove);item.append(buttons);list.append(item);
 }
}
async function load(){
 const g=++generation;status('Loading private drafts…');try{const result=await auth().workspace('list');if(g!==generation)return;rows=result;render();status('Private drafts loaded.')}catch{if(g===generation){rows=[];render();status('Could not load cloud drafts. Sign in and retry.')}}
}
function open(){
 if(!auth()?.getDisplayName()){auth()?.open();return}
 window.modal('My private workspace',`<section><p>Saved to your account in Appwrite. These drafts are not published and do not create real orders or payments.</p><p id="cloud-workspace-status" role="status" aria-live="polite"></p><form id="cloud-workspace-form"><div class="formgroup"><label for="cloud-kind">Draft type</label><select id="cloud-kind" name="kind"><option value="product">Product</option><option value="website">Website</option><option value="app">App</option><option value="settings">Workspace settings</option></select></div><div class="formgroup"><label for="cloud-title">Title</label><input id="cloud-title" name="title" required maxlength="150"></div><div class="formgroup"><label for="cloud-content">Details / notes</label><textarea id="cloud-content" name="content" rows="5" maxlength="12000"></textarea></div><button type="submit" class="btn primary">Save private draft</button><button id="cloud-reset" type="button" class="btn outline">New draft</button></form><div id="cloud-workspace-list"></div></section>`);
 clear();const form=el('cloud-workspace-form');el('cloud-reset').onclick=()=>{editing=null;form.reset();status('New draft')};
 form.onsubmit=async e=>{e.preventDefault();const g=generation,submit=form.querySelector('[type=submit]');submit.disabled=true;const data=Object.fromEntries(new FormData(form));if(editing)data.id=editing;try{await auth().workspace(editing?'update':'create',data);if(g===generation&&form.isConnected){editing=null;form.reset();await load();status('Private draft saved.')}}catch{if(g===generation)status('Save could not be confirmed. Reload before retrying.')}finally{submit.disabled=false}};
 load();
}
window.SolvaWorkspace={open};window.addEventListener('solva:account-changed',e=>{if(!e.detail.signedIn){if(el('cloud-workspace-form')){clear();window.closeModal()}}});
})();