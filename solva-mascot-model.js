/* SolvaAI original low-poly 3D mascot. Y up, +Z forward. */
(function(root){
function model(){
 const parts=[], navy='#0b1d49', blue='#224ec3', white='#f4f7ff', gold='#efbc47', glow='#a4eaff';
 const norm=v=>{let l=Math.hypot(...v)||1;return v.map(x=>x/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], sub=(a,b)=>a.map((v,i)=>v-b[i]), pow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
 function part(name,color,emissive=0){let q={name,color,emissive,positions:[],normals:[],indices:[]};parts.push(q);return q}
 function vertex(q,v,n){q.positions.push(...v);q.normals.push(...norm(n));return q.positions.length/3-1}
 function shell(name,c,r,color,angle=0,p=1,emissive=0){let q=part(name,color,emissive),co=Math.cos(angle),si=Math.sin(angle),rot=v=>[co*v[0]-si*v[1],si*v[0]+co*v[1],v[2]],R=16,S=24;for(let j=0;j<=R;j++){let ph=Math.PI*j/R;for(let i=0;i<=S;i++){let th=2*Math.PI*i/S,u=[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)],v=rot(u.map((x,k)=>r[k]*pow(x,p))),n=rot(u.map((x,k)=>pow(x,2-p)/r[k]));vertex(q,v.map((x,k)=>x+c[k]),n)}}for(let j=0;j<R;j++)for(let i=0;i<S;i++){let a=j*(S+1)+i,b=a+S+1;if(j)q.indices.push(a,a+1,b);if(j<R-1)q.indices.push(a+1,b+1,b)}return q}
 function tube(name,pts,r,color,emissive=0){let q=part(name,color,emissive),S=10;pts.forEach((v,j)=>{let t=norm(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(j-1,0)])),a=norm(cross(t,Math.abs(t[2])>.9?[0,1,0]:[0,0,1])),b=cross(t,a);for(let i=0;i<=S;i++){let th=2*Math.PI*i/S,n=a.map((x,k)=>x*Math.cos(th)+b[k]*Math.sin(th));vertex(q,v.map((x,k)=>x+r*n[k]),n)}});for(let j=0;j<pts.length-1;j++)for(let i=0;i<S;i++){let a=j*(S+1)+i,b=a+S+1;q.indices.push(a,a+1,b,a+1,b+1,b)}return q}
 function arc(name,c,rx,ry,start,end,z,r,col,e=0){let a=[];for(let i=0;i<=20;i++){let t=start+(end-start)*i/20;a.push([c[0]+rx*Math.cos(t),c[1]+ry*Math.sin(t),z])}return tube(name,a,r,col,e)}
 // Cape: curved blue fabric with a gold hem, behind the body.
 const cape=part('Royal cape',blue);let edge=[];for(let j=0;j<=12;j++){let t=j/12;for(let i=0;i<=12;i++){let s=i/12,x=(s-.5)*(0.74+0.55*t)-.30*t,y=-.06-.95*t+.09*Math.sin(s*Math.PI*2)*t,z=-.38-.16*t+.09*Math.sin(s*5+t*2)*t;vertex(cape,[x,y,z],[0,.12,-1]);if(j===12)edge.push([x,y,z])}}for(let j=0;j<12;j++)for(let i=0;i<12;i++){let a=j*13+i,b=a+13;cape.indices.push(a,b,a+1,a+1,b,b+1,a,a+1,b,a+1,b+1,b)}tube('Cape gold hem',edge,.022,gold);
 shell('Body',[0,-.53,0],[.44,.55,.32],white,0,.83);shell('Lower blue shell',[0,-.91,-.02],[.27,.25,.24],blue);shell('Gold hover engine',[0,-1.08,0],[.20,.10,.18],gold,0,1,.35);shell('Chest gold bezel',[0,-.48,.28],[.29,.27,.10],gold,0,.80);shell('Chest screen',[0,-.48,.35],[.25,.23,.065],navy,0,.8);arc('Chest smile',[0,-.48],.12,.09,Math.PI,2*Math.PI,.421,.017,gold,.35);shell('Chest spark',[0,-.40,.425],[.035,.05,.015],gold,0,1,.4);
 shell('Neck collar',[0,-.10,0],[.42,.12,.34],blue);shell('Cape clasp',[0,-.12,.33],[.084,.084,.052],gold);
 // Rounded white helmet, gold rim and blue display.
 shell('Helmet',[0,.53,0],[.78,.62,.57],white,0,.73);shell('Top blue panel',[0,1.04,-.08],[.37,.15,.39],blue,0,.8);shell('Visor gold rim',[0,.53,.39],[.69,.49,.23],gold,0,.76);shell('Navy visor',[0,.53,.435],[.65,.45,.215],navy,0,.76);
 for(let sign of [-1,1]){shell('Earpiece white '+sign,[sign*.74,.52,0],[.16,.29,.25],white);shell('Earpiece blue '+sign,[sign*.84,.52,.02],[.10,.22,.20],blue);shell('Ear gold detail '+sign,[sign*.92,.52,.04],[.035,.13,.12],gold);arc('Happy eye '+sign,[sign*.255,.58],.145,.12,0,Math.PI,.633,.042,glow,.85);arc('Brow '+sign,[sign*.255,.79],.083,.034,.15,Math.PI-.15,.611,.018,glow,.45);for(let i=0;i<2;i++){let x=sign*(.39+i*.055);tube('Gold cheek '+sign+' '+i,[[x,.39,.607],[x+sign*.018,.435,.607]],.013,gold,.7)}}
 arc('Happy smile',[0,.39],.105,.084,Math.PI,2*Math.PI,.657,.026,gold,.55);
 // Friendly raised hand and tablet arm.
 shell('Right upper arm',[.48,-.30,.015],[.16,.32,.15],white,-.76);shell('Right elbow',[.66,-.13,.035],[.14,.14,.14],blue);shell('Right forearm',[.78,.025,.07],[.14,.26,.14],white,-.65);shell('Right glove',[.93,.21,.10],[.18,.15,.15],blue,-.42);shell('Right thumb',[.80,.21,.19],[.09,.12,.08],blue,.55);shell('Left upper arm',[-.45,-.41,.025],[.15,.27,.15],white,.5);shell('Left elbow',[-.52,-.59,.13],[.14,.14,.13],blue);shell('Left forearm',[-.37,-.63,.23],[.16,.23,.14],white,-1.05);shell('Left glove',[-.24,-.57,.35],[.16,.14,.12],blue,-.4);shell('Tablet gold edge',[-.37,-.34,.45],[.215,.31,.044],gold,.22,.37);shell('Tablet blue back',[-.37,-.34,.49],[.193,.287,.034],blue,.22,.37);arc('Tablet gold emblem',[-.37,-.33],.066,.063,.2,Math.PI*1.9,.529,.018,gold,.35);
 let ring=[];for(let i=0;i<=48;i++){let a=i/48*Math.PI*2;ring.push([.55*Math.cos(a),-1.24,.34*Math.sin(a)])}tube('Hover ring',ring,.018,gold,.55);
 return parts;
}
root.SolvaMascotModel=model;if(typeof module==='object'&&module.exports)module.exports=model;
})(typeof globalThis==='object'?globalThis:this);
