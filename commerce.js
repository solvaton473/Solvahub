(function(){
'use strict';
const schemas={
 merchants:{title:'Business registration',fields:[['businessName','Business name','text',150],['country','Country','text',100],['category','Category','text',100,true],['description','Description','textarea',4000,true],['contactEmail','Business email','email',254,true]]},
 storefronts:{title:'Storefronts',fields:[['merchantId','Business','parent','merchants'],['name','Store name','text',150],['slug','URL slug (draft)','text',80],['description','Description','textarea',4000,true],['theme','Theme','select',['navy','gold','light']]]},
 products:{title:'Products',fields:[['storefrontId','Storefront','parent','storefronts'],['name','Product name','text',150],['description','Description','textarea',4000,true],['kind','Product type','select',['digital','service','physical','membership']],['currency','Currency','select',['XCD','USD']],['price','Price','text',10]]},
 support_tickets:{title:'Support and inquiries',fields:[['subject','Subject','text',150],['message','Message','textarea',4000],['category','Category','select',['support','product','account','report']]]},
 conversations:{title:'SolvaAI conversation titles',fields:[['title','Title','text',150]]},
 notifications:{title:'Notifications',fields:[]}
};
let generation=0;
const auth=()=>window.SolvaAuth;
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
function button(text,handler){const b=node('button',text);b.type='button';b.className='btn outline small';b.onclick=handler;return b}
async function open(table='merchants'){
 if(!auth()?.getDisplayName()){auth()?.open();return}
 if(!schemas[table])return;
 const g=++generation,schema=schemas[table];
 window.modal('SolvaBusiness · '+schema.title,'<section id="commerce-root"></section>');
 const root=document.getElementById('commerce-root');
 const active=()=>generation===g&&root.isConnected&&!!auth()?.getDisplayName();
 const nav=node('div');nav.className='quick';for(const [key,value] of Object.entries(schemas))nav.append(button(value.title,()=>open(key)));
 root.append(nav,node('p','Cloud drafts only. Store publishing, payment processing, support delivery and live AI are not enabled.'));
 const status=node('p','Loading…');status.setAttribute('role','status');root.append(status);
 try{
 const rows=await auth().commerce(table,'list');if(!active())return;
 let editing=null;const form=node('form'),fields={};
 if(schema.fields.length){
 for(const [key,label,type,config,optional] of schema.fields){
 const group=node('div');group.className='formgroup';const l=node('label',label);l.htmlFor='commerce-'+key;
 let input;
 if(type==='select'||type==='parent'){
 input=node('select');
 const choices=type==='parent'?(await auth().commerce(config,'list')).map(r=>[r.$id,r.businessName||r.name]):config.map(v=>[v,v]);
 if(!active())return;
 if(type==='parent'&&!choices.length){const empty=node('option','Create the parent record first');empty.value='';input.append(empty)}
 for(const [value,text] of choices){const opt=node('option',text);opt.value=value;input.append(opt)}
 }else{input=node(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;input.maxLength=config}
 input.id=l.htmlFor;input.name=key;input.required=!optional;fields[key]=input;group.append(l,input);form.append(group);
 }
 const submit=node('button','Save private record');submit.type='submit';submit.className='btn primary';form.append(submit,button('New record',()=>{editing=null;form.reset();status.textContent='New record'}));root.append(form);
 form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await auth().commerce(table,editing?'update':'create',{id:editing,data:Object.fromEntries(new FormData(form))});if(active())await open(table)}catch(err){if(active())status.textContent='Could not confirm save. Check fields and reload before retrying.'}finally{submit.disabled=false}};
 }
 const list=node('div');root.append(list);
 if(!rows.length)list.append(node('p','No records yet.'));
 for(const r of rows){
 const item=node('div');item.className='record';const label=node('div');
 label.append(node('strong',r.businessName||r.name||r.subject||r.title||'Record'));
 label.append(node('p',r.priceMinor!==undefined?r.currency+' '+(r.priceMinor/100).toFixed(2):r.body||r.description||r.message||'Private record'));item.append(label);
 if(schema.fields.length){const controls=node('div');controls.className='quick';controls.append(button('Edit',()=>{editing=r.$id;for(const [key,input] of Object.entries(fields))input.value=key==='price'?(r.priceMinor/100).toFixed(2):r[key]??'';status.textContent='Editing private record';Object.values(fields)[0]?.focus()}));
 if(!['merchants','storefronts'].includes(table))controls.append(button('Delete',async()=>{if(!confirm('Delete this private record?'))return;try{await auth().commerce(table,'delete',{id:r.$id});if(active())await open(table)}catch{if(active())status.textContent='Delete could not be confirmed.'}}));
 item.append(controls)}list.append(item)
 }
 status.textContent=rows.length+' record(s) loaded.';
 }catch{if(active())status.textContent='Unable to load. Check the account session and try again.'}
}
window.SolvaCommerce={open};
window.addEventListener('solva:account-changed',e=>{if(!e.detail.signedIn){generation++;if(document.getElementById('commerce-root')){document.getElementById('commerce-root').replaceChildren();window.closeModal()}}});
})();