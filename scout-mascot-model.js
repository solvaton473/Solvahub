/* Sera original low-poly 3D mascot. Y up, +Z forward. */
(function(root){
function model(){
 const parts=[], navy='#0b1d49', blue='#224ec3', white='#f4f7ff', gold='#efbc47', glow='#a4eaff';
 const norm=v=>{let l=Math.hypot(...v)||1;return v.map(x=>x/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], sub=(a,b)=>a.map((v,i)=>v-b[i]), pow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
 function part(name,color,emissive=0){let q={name,color,emissive,positions:[],normals:[],indices:[]};parts.push(q);return q}
 function vertex(q,v,n){q.positions.push(...v);q.normals.push(...norm(n));return q.positions.length/3-1}
 function shell(name,c,r,color,angle=0,p=1,emissive=0){let q=part(name,color,emissive),co=Math.cos(angle),si=Math.sin(angle),rot=v=>[co*v[0]-si*v[1],si*v[0]+co*v[1],v[2]],R=16,S=24;for(let j=0;j<=R;j++){let ph=Math.PI*j/R;for(let i=0;i<=S;i++){let th=2*Math.PI*i/S,u=[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)],v=rot(u.map((x,k)=>r[k]*pow(x,p))),n=rot(u.map((x,k)=>pow(x,2-p)/r[k]));vertex(q,v.map((x,k)=>x+c[k]),n)}}for(let j=0;j<R;j++)for(let i=0;i<S;i++){let a=j*(S+1)+i,b=a+S+1;if(j)q.indices.push(a,a+1,b);if(j<R-1)q.indices.push(a+1,b+1,b)}return q}
 function tube(name,pts,r,color,emissive=0){let q=part(name,color,emissive),S=10;pts.forEach((v,j)=>{let t=norm(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(j-1,0)])),a=norm(cross(t,Math.abs(t[2])>.9?[0,1,0]:[0,0,1])),b=cross(t,a);for(let i=0;i<=S;i++){let th=2*Math.PI*i/S,n=a.map((x,k)=>x*Math.cos(th)+b[k]*Math.sin(th));vertex(q,v.map((x,k)=>x+r*n[k]),n)}});for(let j=0;j<pts.length-1;j++)for(let i=0;i<S;i++){let a=j*(S+1)+i,b=a+S+1;q.indices.push(a,a+1,b,a+1,b+1,b)}return q}
 function arc(name,c,rx,ry,start,end,z,r,col,e=0){let a=[];for(let i=0;i<=20;i++){let t=start+(end-start)*i/20;a.push([c[0]+rx*Math.cos(t),c[1]+ry*Math.sin(t),z])}return tube(name,a,r,col,e)}
 // Sera: sculpted teal hair, porcelain face, gold bow and shopping lens.
 const teal='#126959',mint='#47baa5',dark='#103e43',pearl='#f6f2ef',g='#f5d383',eye='#175a59';
 shell('Back hair',[0,.42,-.17],[.77,.80,.48],teal,0,.85);
 shell('Porcelain face',[0,.47,.19],[.58,.62,.46],pearl,0,.90);
 shell('Crown hair',[0,.95,-.01],[.63,.31,.47],teal,-.18,.9);
 shell('Swept fringe',[-.27,.88,.44],[.27,.48,.16],teal,-.58,.85);
 shell('Fringe highlight',[-.34,.95,.55],[.12,.29,.045],mint,-.60);
 for(const sign of [-1,1]){
  shell('Wavy side hair '+sign,[sign*.59,.22,-.04],[.22,.54,.34],teal,sign*.25);
  shell('Hair curl '+sign,[sign*.60,-.19,.03],[.30,.19,.29],teal,-sign*.27);
  shell('Gold earpiece '+sign,[sign*.59,.48,.10],[.12,.19,.17],g);
  shell('Eye white '+sign,[sign*.23,.49,.59],[.155,.175,.060],pearl);
  shell('Dark outline '+sign,[sign*.23,.52,.635],[.153,.15,.028],dark);
  shell('Eye iris '+sign,[sign*.22,.49,.661],[.106,.128,.037],eye,0,1,.15);
  shell('Eye shine '+sign,[sign*.20,.55,.696],[.036,.04,.012],'#ffffff',0,1,.8);
  arc('Upper eyelash '+sign,[sign*.23,.52],.146,.14,0,Math.PI,.675,.018,dark);
  tube('Outer eyelash '+sign,[[sign*.35,.57,.669],[sign*.40,.63,.64]],.016,dark);
  arc('Gold eyebrow '+sign,[sign*.23,.73],.125,.037,0,Math.PI,.60,.016,g);
  shell('Blush '+sign,[sign*.32,.30,.565],[.090,.044,.015],'#edb9aa',0,1,.18);
 }
 arc('Warm smile',[0,.29],.105,.07,Math.PI,2*Math.PI,.643,.025,'#a0504b');
 shell('Gold bow left',[.29,1.13,.09],[.12,.23,.10],g,.63);
 shell('Gold bow right',[.53,1.15,.09],[.23,.11,.10],g,.45);
 shell('Bow knot',[.39,1.08,.16],[.09,.09,.09],g);
 shell('Neck',[0,-.12,0],[.18,.19,.16],pearl);
 shell('Teal torso',[0,-.44,0],[.34,.35,.25],teal,0,.85);
 shell('Pearl chest',[0,-.38,.19],[.24,.24,.10],pearl,0,.85);
 shell('Gold belt',[0,-.66,0],[.34,.075,.26],g,0,.85);
 shell('Belt clasp',[0,-.66,.25],[.09,.09,.045],g);
 shell('Skirt',[0,-.84,0],[.48,.24,.33],teal,0,.65);
 shell('Gold hem',[0,-1.02,0],[.45,.065,.32],g,0,.85);
 for(const sign of [-1,1]){
  shell('Sleeve '+sign,[sign*.36,-.32,0],[.14,.20,.14],pearl,-sign*.60);
  shell('Forearm '+sign,[sign*.50,-.46,.10],[.12,.21,.13],pearl,-sign*.8);
  shell('Gold cuff '+sign,[sign*.61,-.38,.16],[.13,.07,.13],g);
  shell('Glove '+sign,[sign*.68,-.28,.18],[.12,.13,.10],pearl);
 }
 tube('Lens handle',[[-.68,-.25,.23],[-.80,.02,.30]],.05,teal);
 shell('Lens gold rim',[-.82,.13,.32],[.22,.22,.075],g);
 shell('Mint lens',[-.82,.13,.38],[.17,.17,.043],mint,0,1,.28);
 arc('Lens shine',[-.82,.13],.11,.11,.9,2.7,.425,.016,pearl,.7);
 shell('Shopping bag',[.76,-.61,.23],[.23,.26,.10],teal,.10,.45);
 arc('Bag handle',[.74,-.41],.13,.17,0,Math.PI,.27,.021,g);
 tube('Bag icon',[[.65,-.61,.34],[.69,-.69,.34],[.82,-.69,.34],[.86,-.60,.34],[.65,-.60,.34]],.015,g);
 return parts;
}
root.ScoutMascotModel=model;if(typeof module==='object'&&module.exports)module.exports=model;
})(typeof globalThis==='object'?globalThis:this);
