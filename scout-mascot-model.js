/* Scout original low-poly 3D mascot. Y up, +Z forward. */
(function(root){
function model(){
 const parts=[], navy='#0b1d49', blue='#224ec3', white='#f4f7ff', gold='#efbc47', glow='#a4eaff';
 const norm=v=>{let l=Math.hypot(...v)||1;return v.map(x=>x/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], sub=(a,b)=>a.map((v,i)=>v-b[i]), pow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
 function part(name,color,emissive=0){let q={name,color,emissive,positions:[],normals:[],indices:[]};parts.push(q);return q}
 function vertex(q,v,n){q.positions.push(...v);q.normals.push(...norm(n));return q.positions.length/3-1}
 function shell(name,c,r,color,angle=0,p=1,emissive=0){let q=part(name,color,emissive),co=Math.cos(angle),si=Math.sin(angle),rot=v=>[co*v[0]-si*v[1],si*v[0]+co*v[1],v[2]],R=16,S=24;for(let j=0;j<=R;j++){let ph=Math.PI*j/R;for(let i=0;i<=S;i++){let th=2*Math.PI*i/S,u=[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)],v=rot(u.map((x,k)=>r[k]*pow(x,p))),n=rot(u.map((x,k)=>pow(x,2-p)/r[k]));vertex(q,v.map((x,k)=>x+c[k]),n)}}for(let j=0;j<R;j++)for(let i=0;i<S;i++){let a=j*(S+1)+i,b=a+S+1;if(j)q.indices.push(a,a+1,b);if(j<R-1)q.indices.push(a+1,b+1,b)}return q}
 function tube(name,pts,r,color,emissive=0){let q=part(name,color,emissive),S=10;pts.forEach((v,j)=>{let t=norm(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(j-1,0)])),a=norm(cross(t,Math.abs(t[2])>.9?[0,1,0]:[0,0,1])),b=cross(t,a);for(let i=0;i<=S;i++){let th=2*Math.PI*i/S,n=a.map((x,k)=>x*Math.cos(th)+b[k]*Math.sin(th));vertex(q,v.map((x,k)=>x+r*n[k]),n)}});for(let j=0;j<pts.length-1;j++)for(let i=0;i<S;i++){let a=j*(S+1)+i,b=a+S+1;q.indices.push(a,a+1,b,a+1,b+1,b)}return q}
 function arc(name,c,rx,ry,start,end,z,r,col,e=0){let a=[];for(let i=0;i<=20;i++){let t=start+(end-start)*i/20;a.push([c[0]+rx*Math.cos(t),c[1]+ry*Math.sin(t),z])}return tube(name,a,r,col,e)}
 // Scout: rounded teal explorer, antenna, gold search lens, friendly visor.
 shell('Mint shell',[0,.30,0],[.82,.63,.58],'#68d8bd',0,.78);
 shell('Teal visor rim',[0,.30,.42],[.70,.48,.23],'#126959',0,.77);
 shell('Deep teal visor',[0,.30,.46],[.65,.43,.22],'#082b35',0,.77);
 for(const sign of [-1,1]){
  shell('Round eye '+sign,[sign*.24,.36,.677],[.09,.11,.033],'#c9fff0',0,1,.9);
  shell('Ear shell '+sign,[sign*.79,.26,0],[.12,.20,.23],'#168578');
  shell('Ear gold detail '+sign,[sign*.88,.26,.02],[.035,.115,.12],'#f5d383');
 }
 arc('Friendly smile',[0,.16],.13,.085,Math.PI,2*Math.PI,.69,.025,'#f5d383',.6);
 tube('Antenna',[[0,.87,0],[0,1.13,0]],.043,'#126959');
 shell('Antenna light',[0,1.20,0],[.12,.12,.12],'#f5d383',0,1,.65);
 shell('Hover body',[0,-.56,0],[.43,.34,.35],'#168578',0,.85);
 shell('Gold hover engine',[0,-.83,0],[.23,.09,.20],'#f5d383',0,1,.4);
 shell('Left arm',[-.47,-.49,0],[.14,.25,.15],'#68d8bd',-.52);
 shell('Right arm',[.50,-.48,.08],[.14,.25,.15],'#68d8bd',.55);
 shell('Search badge',[.60,-.61,.38],[.30,.30,.085],'#f5d383');
 arc('Magnifier rim',[.56,-.56],.115,.115,0,2*Math.PI,.48,.025,'#103e43');
 tube('Magnifier handle',[[.64,-.64,.48],[.74,-.74,.48]],.033,'#103e43');
 let ring=[];for(let i=0;i<=48;i++){let a=i/48*Math.PI*2;ring.push([.50*Math.cos(a),-1.03,.32*Math.sin(a)])}tube('Hover ring',ring,.018,'#f5d383',.4);
 return parts;
}
root.ScoutMascotModel=model;if(typeof module==='object'&&module.exports)module.exports=model;
})(typeof globalThis==='object'?globalThis:this);
