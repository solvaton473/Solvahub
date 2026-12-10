/* Use optimized humanoid renders by default. Load the original local 3D renderer only if artwork fails. */
(function(){
'use strict';
const fallback={
 auren:['solva-mascot-model.js','solva-mascot.js?v=0.4.0-role-mascots'],
 sera:['scout-mascot-model.js?v=0.3.2','scout-mascot.js?v=0.4.0-role-mascots']
};
const started=new Set();
function script(url){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
function useFallback(name){if(started.has(name)||!fallback[name])return;started.add(name);const [model,renderer]=fallback[name];script(model).then(()=>script(renderer)).catch(()=>{/* The text symbol or legacy SVG remains visible. */})}
for(const img of document.querySelectorAll('img.humanoid-portrait[data-mascot]')){
 const host=img.parentElement,name=img.dataset.mascot;
 let settled=false;
 function ready(){if(settled)return;settled=true;host.classList.add('humanoid-ready')}
 function failed(){if(settled)return;settled=true;host.classList.remove('humanoid-ready');if(name==='sera'){img.removeAttribute('data-mascot');img.classList.remove('humanoid-portrait');img.src='solvascout.svg?v=0.3.2'}else img.remove();useFallback(name)}
 img.addEventListener('load',ready,{once:true});img.addEventListener('error',failed,{once:true});
 if(img.complete){if(img.naturalWidth>0)ready();else failed()}
}
})();
