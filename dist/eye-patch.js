import * as T from './vendor/three.module.js';
import {wearableMaterial,solidMesh,ball,roundBox} from './wearable-meshes.js';

// Eye patches, gauze pads, bandages and blindfolds. Every piece is laid onto
// the sculpted skull: patches follow surface.front, straps and bandages are
// rings around the head whose rails are ray-cast onto the skull, so nothing
// floats off or sinks into a different head shape.
export const eyePatchStyles=['none','oval','triangle','square','medical','bandage','blindfold','wrap'];
export const eyePatchDefaultColors={oval:'#3b3742',triangle:'#3b3742',square:'#3b3742',medical:'#f4efe6',bandage:'#f4efe6',blindfold:'#4b4458',wrap:'#f4efe6'};
const cache=new WeakMap();

// Centre of each painted eye in skull coordinates, from the face atlas
// placement in head-texture.js (atlas 128×96 drawn at 102,592 size 820×369).
export function eyeCenter(s,side){
 const baseX=side<0?30:92,fx=64+(baseX-64)*(s.eyeSpacing??1),fy=43+(s.eyeY??0)*48;
 return[(102+fx*820/128)/512-1,2.6-(592+fy*369/96)/512];
}

function cached(surface,key,make){let m=cache.get(surface);if(!m){m=new Map();cache.set(surface,m);}if(!m.has(key))m.set(key,make());return m.get(key).clone();}

// One shared vertex per position, so curved pads and bands shade smoothly.
function indexed(values,origin){
 const map=new Map(),positions=[],index=[];
 for(let i=0;i<values.length;i+=3){const key=values.slice(i,i+3).map(v=>v.toFixed(4)).join(',');let k=map.get(key);if(k===undefined){k=positions.length/3;map.set(key,k);positions.push(values[i]-origin[0],values[i+1]-origin[1],values[i+2]-origin[2]);}index.push(k);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(index);g.computeVertexNormals();return g;
}

// A soft pad of the given 2D outline, lifted off the face and gently domed.
// The outline is drawn in the plane touching the skull at `anchor` (the eye)
// and pressed onto the skull along that point's normal, so a pad on an eye
// set far out to the side bends round the cheek instead of sliding off it.
// Outline edges are kept short so the walls meet the faces.
function padGeometry(surface,origin,outline,{lift=.012,thick=.022,dome=.012,anchor}={}){
 const dense=[];for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.022));for(let k=0;k<n;k++)dense.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
 const xs=dense.map(p=>p[0]),ys=dense.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2,hw=(Math.max(...xs)-Math.min(...xs))/2,hh=(Math.max(...ys)-Math.min(...ys))/2;
 const [ax,ay]=anchor??[cx,cy],front=(x,y)=>surface.front(x,y)??.5,E=new T.Vector3(ax,ay,front(ax,ay));
 const N=new T.Vector3(-(front(ax+.02,ay)-front(ax-.02,ay))/.04,-(front(ax,ay+.02)-front(ax,ay-.02))/.04,1).normalize(),T1=new T.Vector3(0,1,0).cross(N).normalize(),T2=N.clone().cross(T1);
 const hits=new Map(),base=(x,y)=>{const key=x.toFixed(4)+','+y.toFixed(4);if(!hits.has(key)){const P=E.clone().addScaledVector(T1,x-ax).addScaledVector(T2,y-ay),hit=surface.ray(P.clone().addScaledVector(N,1.5).toArray(),N.clone().negate().toArray());hits.set(key,hit?new T.Vector3(...hit):P);}return hits.get(key);};
 const at=(x,y,top)=>base(x,y).clone().addScaledVector(N,lift+(top?thick+dome*Math.max(0,1-((x-cx)/hw)**2-((y-cy)/hh)**2):0)).toArray();
 const shape=new T.Shape(dense.map(p=>new T.Vector2(...p))),flat=new T.ShapeGeometry(shape),p=flat.attributes.position,tri=[];
 const ii=Array.from(flat.index.array);flat.dispose();
 const split=(a,b,c,d=0)=>{const v=[a,b,c],e=[0,1,2].map(i=>Math.hypot(v[i][0]-v[(i+1)%3][0],v[i][1]-v[(i+1)%3][1])),m=e.indexOf(Math.max(...e));if(e[m]>.03&&d<8){const x=v[m],y=v[(m+1)%3],w=v[(m+2)%3],mid=[(x[0]+y[0])/2,(x[1]+y[1])/2];split(x,mid,w,d+1);split(mid,y,w,d+1);}else tri.push([a,b,c]);};
 for(let i=0;i<ii.length;i+=3)split(...ii.slice(i,i+3).map(j=>[p.getX(j),p.getY(j)]));
 const values=[];
 for(const[a,b,c]of tri){for(const q of[a,b,c])values.push(...at(q[0],q[1],true));for(const q of[a,c,b])values.push(...at(q[0],q[1],false));}
 const ccw=T.ShapeUtils.isClockWise(dense.map(q=>new T.Vector2(...q)))?-1:1;
 for(let i=0;i<dense.length;i++){const a=dense[i],b=dense[(i+1)%dense.length],aT=at(...a,true),bT=at(...b,true),aB=at(...a,false),bB=at(...b,false);if(ccw>0)values.push(...aB,...bB,...bT,...aB,...bT,...aT);else values.push(...aB,...bT,...bB,...aB,...aT,...bT);}
 return indexed(values,origin);
}

// A band around the head. Its plane holds `center` and `through` and is
// rolled by `tilt` about the line between them; `from`..`to` is the arc.
function bandGeometry(surface,origin,{center,through,tilt=0,width=.04,thick=.012,lift=.008,from=-Math.PI,to=Math.PI,samples=72}){
 const c=new T.Vector3(...center),u=new T.Vector3(...through).sub(c).normalize(),up=new T.Vector3(0,1,0),n0=up.clone().addScaledVector(u,-u.dot(up)).normalize();
 const n=n0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(u.clone().cross(n0),Math.sin(tilt)).normalize(),v=n.clone().cross(u).normalize();
 // Rails across the width too, so a wide bandage follows the skull's curve
 // instead of spanning it with one flat chord the head pokes through.
 const closed=to-from>=Math.PI*2-1e-6,count=closed?samples:samples+1,across=Math.max(1,Math.ceil(width/.035)),rails=[];
 for(let i=0;i<count;i++){
  const t=from+(to-from)*i/samples,d=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
  rails.push(Array.from({length:across+1},(_,j)=>{const e=-width/2+width*j/across,dir=d.clone().multiplyScalar(.75).addScaledVector(n,e).normalize(),hit=surface.ray(c.clone().addScaledVector(dir,3).toArray(),dir.clone().negate().toArray()),p=hit?new T.Vector3(...hit):c.clone().addScaledVector(dir,.72);return[p.clone().addScaledVector(dir,lift).toArray(),p.clone().addScaledVector(dir,lift+thick).toArray()];}));
 }
 const values=[],quad=(a,b,c2,d)=>values.push(...a,...b,...c2,...a,...c2,...d);
 const segments=closed?count:count-1;
 for(let i=0;i<segments;i++){
  const A=rails[i],B=rails[(i+1)%count];
  for(let j=0;j<across;j++){quad(A[j][1],B[j][1],B[j+1][1],A[j+1][1]);quad(A[j+1][0],B[j+1][0],B[j][0],A[j][0]);}
  quad(A[across][1],B[across][1],B[across][0],A[across][0]);quad(A[0][0],B[0][0],B[0][1],A[0][1]);
 }
 if(!closed)for(const[R,s]of[[rails[0],1],[rails.at(-1),-1]])for(let j=0;j<across;j++){if(s>0)quad(R[j][0],R[j][1],R[j+1][1],R[j+1][0]);else quad(R[j+1][0],R[j+1][1],R[j][1],R[j][0]);}
 return indexed(values,origin);
}

const ellipse=(cx,cy,rx,ry,n=40)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2;return[cx+Math.cos(a)*rx,cy+Math.sin(a)*ry];});
function rounded(points,r,steps=5){const out=[];for(let i=0;i<points.length;i++){const p=points[i],a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length],da=Math.hypot(a[0]-p[0],a[1]-p[1]),db=Math.hypot(b[0]-p[0],b[1]-p[1]),k=Math.min(r,da/2,db/2),s=[p[0]+(a[0]-p[0])*k/da,p[1]+(a[1]-p[1])*k/da],e=[p[0]+(b[0]-p[0])*k/db,p[1]+(b[1]-p[1])*k/db];for(let j=0;j<=steps;j++){const t=j/steps,m=1-t;out.push([m*m*s[0]+2*m*t*p[0]+t*t*e[0],m*m*s[1]+2*m*t*p[1]+t*t*e[1]]);}}return out;}
const rotated=(points,cx,cy,angle)=>points.map(([x,y])=>{const dx=x-cx,dy=y-cy;return[cx+dx*Math.cos(angle)-dy*Math.sin(angle),cy+dx*Math.sin(angle)+dy*Math.cos(angle)];});

export function addEyePatch(head,s,origin,surface){
 const style=s.eyePatch;if(!style||style==='none')return null;
 const group=new T.Group();group.name='EyePatch';head.add(group);
 const cloth=wearableMaterial(s,'eyePatchColor',null,{side:T.DoubleSide});
 // Blindfolds and the two-eye bandage wrap cover both eyes as one piece.
 const pair=style==='blindfold'||style==='wrap'&&s.eyePatchSide==='both',k=s.eyeSize??1,sides=pair?[]:s.eyePatchSide==='both'?[-1,1]:[s.eyePatchSide==='right'?1:-1];
 const key=[style,s.eyePatchSide,s.eyeSpacing,s.eyeY,k].join('|'),mesh=(name,make,material=cloth)=>solidMesh(group,cached(surface,key+'|'+name,make),material,[0,0,0],[1,1,1],name);
 const [lx,ly]=eyeCenter(s,-1),[rx]=eyeCenter(s,1),eyeY=ly,front=(x,y)=>surface.front(x,y)??.55;
 for(const side of sides){
  const[ex,ey]=eyeCenter(s,side),through=[ex,ey,front(ex,ey)],tag=side<0?'L':'R',lean=side<0?1:-1;
  if(['oval','triangle','square'].includes(style)){
   const outline=style==='oval'?ellipse(ex,ey,.275*k,.245*k):style==='triangle'?rounded([[ex-.32*k,ey+.20*k],[ex+.32*k,ey+.20*k],[ex,ey-.31*k]],.08*k):rounded([[ex-.28*k,ey-.22*k],[ex+.28*k,ey-.22*k],[ex+.28*k,ey+.22*k],[ex-.28*k,ey+.22*k]],.07*k);
   mesh('EyePatchPad'+tag,()=>padGeometry(surface,origin,outline,{lift:.012,thick:.024,dome:.014,anchor:[ex,ey]}));
   // Strings: one across the forehead, plus a lower one round the back for two-string patches.
   const upper=style==='square'?.13*k:style==='triangle'?.08*k:0;
   mesh('EyePatchStrap'+tag,()=>bandGeometry(surface,origin,{center:[0,ey+upper,0],through:[ex,ey+upper,front(ex,ey+upper)],tilt:lean*(style==='square'?.32:.52),width:.035,thick:.012,lift:.006}));
   if(style!=='oval')mesh('EyePatchStrapBack'+tag,()=>bandGeometry(surface,origin,{center:[0,ey-.07*k,0],through:[ex,ey-.07*k,front(ex,ey-.07*k)],tilt:-lean*.08,width:.035,thick:.012,lift:.006,from:side<0?-Math.PI:0,to:side<0?0:Math.PI,samples:40}));
  }
  if(style==='medical'){
   // A quilted gauze pad (eyePatchColor) on a thin elastic round the head.
   const elastic=wearableMaterial(s,null,'#d9cbb6',{side:T.DoubleSide}),seam=wearableMaterial(s,null,'#cfc6b9');
   const w=.27*k,h=.23*k;
   mesh('EyePatchPad'+tag,()=>padGeometry(surface,origin,rounded([[ex-w,ey-h],[ex+w,ey-h],[ex+w,ey+h],[ex-w,ey+h]],.10*k),{lift:.012,thick:.026,dome:0,anchor:[ex,ey]}));
   for(const f of[-1/3,1/3]){
    mesh('EyePatchSeamV'+tag+f,()=>padGeometry(surface,origin,rounded([[ex+f*w*1.6-.008,ey-h*.78],[ex+f*w*1.6+.008,ey-h*.78],[ex+f*w*1.6+.008,ey+h*.78],[ex+f*w*1.6-.008,ey+h*.78]],.004),{lift:.037,thick:.006,dome:0,anchor:[ex,ey]}),seam);
    mesh('EyePatchSeamH'+tag+f,()=>padGeometry(surface,origin,rounded([[ex-w*.82,ey+f*h*1.4-.008],[ex+w*.82,ey+f*h*1.4-.008],[ex+w*.82,ey+f*h*1.4+.008],[ex-w*.82,ey+f*h*1.4+.008]],.004),{lift:.037,thick:.006,dome:0,anchor:[ex,ey]}),seam);
   }
   mesh('EyePatchStrap'+tag,()=>bandGeometry(surface,origin,{center:[0,ey+.05*k,0],through:[ex,ey+.05*k,front(ex,ey+.05*k)],tilt:lean*.40,width:.03,thick:.010,lift:.006}),elastic);
  }
  if(style==='bandage')mesh('EyePatchBandage'+tag,()=>bandGeometry(surface,origin,{center:[0,ey,0],through,tilt:lean*.60,width:.32*k,thick:.018,lift:.010}));
  if(style==='wrap')[.30,.62,.92].forEach((tilt,i)=>mesh('EyePatchWrap'+tag+i,()=>bandGeometry(surface,origin,{center:[0,ey,0],through,tilt:lean*tilt,width:.24*k,thick:.014,lift:.010+i*.016})));
 }
 const mid=(lx+rx)/2,between=[mid,eyeY,front(mid,eyeY)];
 if(style==='wrap'&&pair)[-.28,0,.28].forEach((tilt,i)=>mesh('EyePatchWrapBoth'+i,()=>bandGeometry(surface,origin,{center:[0,eyeY,0],through:between,tilt,width:.25*k,thick:.014,lift:.010+i*.016})));
 if(style==='blindfold'){
  mesh('EyePatchBlindfold',()=>bandGeometry(surface,origin,{center:[0,eyeY,0],through:between,width:.36*k,thick:.022,lift:.010}));
  const back=surface.ray([0,eyeY,-3],[0,0,1])??[0,eyeY,-.63],knot=new T.Group();knot.name='EyePatchKnot';knot.position.set(0,eyeY-origin[1],back[2]-.035);group.add(knot);
  ball(knot,cloth,[0,0,0],[.085,.075,.05],'EyePatchKnotBall');
  for(const turn of[-1,1]){const tail=solidMesh(knot,roundBox(.075,.30,.022,.02),cloth,[turn*.05,-.15,-.01],[1,1,1],'EyePatchTail');tail.rotation.z=turn*.28;}
 }
 return group;
}
