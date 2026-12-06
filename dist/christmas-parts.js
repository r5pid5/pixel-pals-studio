import * as T from './vendor/three.module.js';
import {wearableMaterial,solidMesh,ball,lineTube,roundBox} from './wearable-meshes.js';
const hatCache=new WeakMap();

// A bent cone seated on the crown like the sleep cap, with a rolled fur brim.
// The pom hangs from its own pivot so winter motions can swing it.
export function addSantaHat(head,s,origin,surface){
 const crown=surface.top(0,0),cap=new T.Group();cap.name='SantaHat';cap.position.y=crown-origin[1];head.add(cap);
 const fabric=wearableMaterial(s,'santaHatColor'),fur=wearableMaterial(s,null,'#f7f1e4');
 let shape=hatCache.get(surface);
 if(!shape){
  const controls=[[0,0,0,.52],[0,.16,.015,.45],[.02,.36,.05,.30],[.09,.50,.14,.18],[.20,.54,.26,.105],[.29,.47,.345,.055],[.32,.35,.37,.018]],curve=new T.CatmullRomCurve3(controls.map(v=>new T.Vector3(...v.slice(0,3)))),rows=[];
  for(let i=0;i<=32;i++){const t=i/32,p=curve.getPoint(t),k=Math.min(controls.length-2,Math.floor(t*(controls.length-1))),r=T.MathUtils.lerp(controls[k][3],controls[k+1][3],t*(controls.length-1)-k);rows.push([p.x,p.y,p.z,r]);}
  const segments=48,positions=[],indices=[],vertex=(i,j)=>i*segments+(j+segments)%segments;
  for(let i=0;i<rows.length;i++){
   const [cx,cy,cz,r]=rows[i],axis=curve.getTangent(i/32).normalize(),u=new T.Vector3(axis.y,-axis.x,0).normalize(),v=u.clone().cross(axis).normalize();
   for(let j=0;j<segments;j++){const a=j/segments*Math.PI*2,p=new T.Vector3(cx,cy,cz).addScaledVector(u,Math.cos(a)*r).addScaledVector(v,Math.sin(a)*r*.80),top=surface.top(p.x,p.z);p.y=i===0?(top??crown)-crown+.024:Math.max(p.y,(top??-Infinity)-crown+.024);positions.push(...p.toArray());}
  }
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<segments;j++){const a=vertex(i,j),b=vertex(i,j+1),c=vertex(i+1,j+1),d=vertex(i+1,j);indices.push(a,c,b,a,d,c);}
  const tip=positions.length/3;positions.push(rows.at(-1)[0],rows.at(-1)[1]-.005,rows.at(-1)[2]);for(let j=0;j<segments;j++)indices.push(vertex(rows.length-1,j),tip,vertex(rows.length-1,j+1));
  const bottom=positions.length/3;positions.push(0,-.14,0);for(let j=0;j<segments;j++)indices.push(bottom,vertex(0,j),vertex(0,j+1));
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const edge=[];for(let j=0;j<=segments;j++){const k=vertex(0,j)*3;edge.push([positions[k],positions[k+1]+.030,positions[k+2]]);}
  shape={geometry,edge,tip:rows.at(-1).slice(0,3)};hatCache.set(surface,shape);
 }
 solidMesh(cap,shape.geometry.clone(),fabric,[0,0,0],[1,1,1],'SantaHatCone').userData.smoothAccessory=true;
 solidMesh(cap,lineTube(shape.edge,.058,96),fur,[0,0,0],[1,1,1],'SantaHatBrim').userData.smoothAccessory=true;
 const pom=new T.Group();pom.name='SantaHatPom';pom.position.fromArray(shape.tip);cap.add(pom);
 ball(pom,fur,[0,-.055,0],[.09,.09,.09],'SantaHatPomBall').userData.smoothAccessory=true;
 return cap;
}

// Small branching antlers rooted on the crown and a round red nose on the face.
export function addRudolph(head,s,origin,surface){
 const crown=surface.top(0,0),centerY=crown-origin[1]-.30,group=new T.Group();group.name='Rudolph';group.position.y=centerY;head.add(group);
 const horn=wearableMaterial(s,'rudolphColor'),nose=wearableMaterial(s,null,'#d2645c',{roughness:.5});
 if(s.species!=='antler')for(const side of[-1,1]){
  const base=(surface.top(side*.27,-.10)??crown)-.035-origin[1]-centerY;
  const paths=[[[.27,0,-.10],[.31,.22,-.12],[.27,.47,-.11]],[[.30,.20,-.12],[.47,.35,-.12]],[[.285,.36,-.115],[.13,.45,-.115]]];
  for(const path of paths){const points=path.map(([x,y,z])=>[side*x,base+y,z]);solidMesh(group,lineTube(points,.034,8),horn,[0,0,0],[1,1,1],'RudolphAntler');for(const end of[points[0],points.at(-1)])ball(group,horn,end,[.034,.034,.034],'RudolphAntler');}
 }
 const noseY=1.05,noseZ=surface.front(0,noseY)??.6;
 ball(group,nose,[0,noseY-origin[1]-centerY,noseZ+.024],[.066,.060,.054],'RudolphNose').userData.smoothAccessory=true;
 return group;
}

// A thick wrap around the neck with two hanging ends on the chest.
export function addScarf(spine,s){
 const group=new T.Group();group.name='Scarf';spine.add(group);
 const wool=wearableMaterial(s,'scarfColor',null,{side:T.DoubleSide}),stripe=wearableMaterial(s,null,'#f6efe2');
 const profile=[[.15,.917],[.215,.838],[.275,.67],[.306,.46],[.310,.344]],bodyRadius=y=>{for(let i=0;i<profile.length-1;i++){const[r1,y1]=profile[i],[r2,y2]=profile[i+1];if(y<=y1&&y>=y2)return r1+(r2-r1)*(y1-y)/(y1-y2);}return .15;};
 const columns=40,rows=8,height=.335,radius=bodyRadius(height+.54615383)+.05,positions=[],indices=[];
 for(let i=0;i<=columns;i++){const a=i/columns*Math.PI*2,nx=Math.cos(a),nz=Math.sin(a),fold=1+.05*Math.sin(a*9);for(let j=0;j<rows;j++){const b=j/rows*Math.PI*2,out=Math.cos(b)*.042*fold,up=Math.sin(b)*.054;positions.push((nx*radius+nx*out)*s.body,height+up,nz*radius*.79+nz*out);}}
 for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){const a=i*rows+j,b=i*rows+(j+1)%rows,c=a+rows,d=b+rows;indices.push(a,c,b,b,c,d);}
 const wrap=new T.BufferGeometry();wrap.setAttribute('position',new T.Float32BufferAttribute(positions,3));wrap.setIndex(indices);wrap.computeVertexNormals();solidMesh(group,wrap,wool,[0,0,0],[1,1,1],'ScarfWrap').userData.smoothAccessory=true;
 const frontZ=y=>(bodyRadius(y+.54615383)+.078)*.79;
 ball(group,wool,[-.10*s.body,.305,frontZ(.305)+.012],[.062,.056,.046],'ScarfKnot').userData.smoothAccessory=true;
 for(const[x,length,turn]of[[-.135,.25,.13],[-.045,.20,-.11]]){
  const top=.295,bottom=top-length,end=new T.Group();end.name='ScarfEnd';end.position.set(x*s.body,(top+bottom)/2,(frontZ(top)+frontZ(bottom))/2+.012);end.rotation.set(-Math.atan2(frontZ(bottom)-frontZ(top),length),0,turn);group.add(end);
  solidMesh(end,roundBox(.088,length,.030,.02),wool,[0,0,0],[1,1,1],'ScarfEndCloth');
  solidMesh(end,roundBox(.092,.028,.034,.008),stripe,[0,-length/2+.045,0],[1,1,1],'ScarfStripe');
 }
 return group;
}

// Wrapped box, lid, crossed ribbon and bow. Shared by the hand-held part and
// the two-handed motion prop.
export function giftBoxMeshes(parent,s){
 const paper=wearableMaterial(s,'giftBoxColor'),ribbon=wearableMaterial(s,null,'#c8706a');
 solidMesh(parent,roundBox(.26,.20,.26,.02),paper,[0,0,0],[1,1,1],'GiftBoxBody');
 solidMesh(parent,roundBox(.285,.06,.285,.02),paper,[0,.115,0],[1,1,1],'GiftBoxLid');
 solidMesh(parent,roundBox(.05,.25,.292,.005),ribbon,[0,.0225,0],[1,1,1],'GiftRibbon');
 solidMesh(parent,roundBox(.292,.25,.05,.005),ribbon,[0,.0225,0],[1,1,1],'GiftRibbon');
 for(const side of[-1,1]){const loop=ball(parent,ribbon,[side*.058,.168,0],[.062,.034,.032],'GiftBow');loop.rotation.z=side*.38;}
 ball(parent,ribbon,[0,.158,0],[.028,.026,.028],'GiftBow');
 return parent;
}
export function addGiftBox(wrist,s){
 const group=new T.Group();group.name='GiftBox';group.position.set(.02,-.05,.19);group.rotation.y=.30;group.scale.setScalar(.8);wrist.add(group);
 return giftBoxMeshes(group,s);
}

export function addChristmasParts(bones,s,origin,surface){
 if(s.santaHat)addSantaHat(bones[5],s,origin,surface);
 if(s.rudolph)addRudolph(bones[5],s,origin,surface);
 if(s.scarf)addScarf(bones[3],s);
 if(s.giftBox)addGiftBox(bones[9],s);
}
