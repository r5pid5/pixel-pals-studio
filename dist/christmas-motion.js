import * as T from './vendor/three.module.js';
import {solidMesh,ball,lineTube} from './wearable-meshes.js';
import {hand} from './social-motion.js';
import {addSantaHat,giftBoxMeshes} from './christmas-parts.js';
import {facetMesh} from './surface.js';

export const christmasMotionNames={snowDay:'눈 내리는 날',santaJingle:'산타 모자 방울 딸랑',treeTwinkle:'트리 전구 반짝반짝',giftHop:'선물 들고 통통'};
export const christmasMotions=new Set(Object.keys(christmasMotionNames));
const cache=new WeakMap(),axisY=new T.Vector3(0,1,0),white=new T.Color('#ffffff');
const seeded=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);

function create(a,id){
 const s=a.root.userData.pixelPals.state,g=new T.Group();g.name='MotionProp-'+id;g.userData.motionProp=true;
 const material=(color,options={})=>s.shading?new T.MeshStandardMaterial({color,roughness:.9,...options}):new T.MeshBasicMaterial({color});
 if(id==='snow'){
  // Each flake falls a whole number of times per six-second loop.
  a.root.add(g);const flake=new T.OctahedronGeometry(1,0),snow=material('#d3e2f0');g.userData.flakes=[];
  for(let i=0;i<46;i++){const mesh=solidMesh(g,flake,snow);mesh.castShadow=false;mesh.userData.smoothAccessory=true;g.userData.flakes.push({mesh,size:.024+.022*seeded(i),x:(seeded(i+50)-.5)*3.4,z:(seeded(i+100)-.5)*2.2+.1,turns:1+Math.floor(seeded(i+150)*2),phase:seeded(i+200),sway:.05+.07*seeded(i+250)});}
 }else if(id==='snowman'){
  a.root.add(g);g.position.set(-1.02,0,.22);g.rotation.y=.38;
  const body=material('#eef2f6'),coal=material('#4a4750'),carrot=material('#e0955a'),twig=material('#8a6c52'),wool=material('#c8706a');
  for(const[r,y]of[[.26,.235],[.19,.60],[.14,.865]])solidMesh(g,new T.IcosahedronGeometry(r,1),body,[0,y,0]);
  for(const side of[-1,1]){ball(g,coal,[side*.047,.895,.122],[.016,.016,.012]);solidMesh(g,lineTube([[side*.17,.62,0],[side*.33,.74,.02],[side*.41,.85,.03]],.012,4),twig);solidMesh(g,lineTube([[side*.33,.74,.02],[side*.40,.72,.05]],.009,2),twig);}
  const nose=solidMesh(g,new T.ConeGeometry(.024,.10,6),carrot,[0,.862,.18]);nose.rotation.x=Math.PI/2;
  for(const y of[.55,.63])ball(g,coal,[0,y,Math.sqrt(.19**2-(y-.60)**2)+.004],[.017,.017,.012]);
  const scarf=solidMesh(g,new T.TorusGeometry(.128,.032,6,14),wool,[0,.752,0]);scarf.rotation.x=Math.PI/2;
  solidMesh(g,new T.CapsuleGeometry(.028,.10,2,6),wool,[.085,.69,.105]).rotation.z=-.25;
 }else if(id==='tree'){
  a.root.add(g);g.position.set(-1.05,0,.15);g.userData.bulbs=[];
  solidMesh(g,new T.CylinderGeometry(.07,.085,.22,8),material('#8a6c52'),[0,.11,0]);
  const tiers=[[.52,.62,.22,'#7fa387'],[.42,.55,.585,'#8bad91'],[.30,.48,.93,'#97b79b']];
  for(const[r,h,y,color]of tiers)solidMesh(g,new T.ConeGeometry(r,h,9),material(color),[0,y+h/2,0]);
  const colors=['#d9756d','#e9c66d','#8fb8d6','#f4ead3'];
  for(let i=0;i<18;i++){const[r,h,y]=tiers[i%3],f=.14+.52*seeded(i+7),angle=i*2.39996,rr=r*(1-f)+.012,base=new T.Color(colors[i%4]),bulb=ball(g,material(colors[i%4],{emissive:base.clone(),emissiveIntensity:.1,roughness:.5}),[Math.cos(angle)*rr,y+f*h,Math.sin(angle)*rr],[.034,.034,.034],'TreeBulb');bulb.castShadow=false;bulb.userData.smoothAccessory=true;g.userData.bulbs.push({mesh:bulb,base});}
  const shape=new T.Shape();for(let i=0;i<10;i++){const angle=Math.PI/2+i*Math.PI/5,r=i%2?.048:.11,p=[Math.cos(angle)*r,Math.sin(angle)*r];i?shape.lineTo(...p):shape.moveTo(...p);}shape.closePath();
  const gold=new T.Color('#e9c876'),star=solidMesh(g,new T.ExtrudeGeometry(shape,{depth:.04,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:1}),material('#e9c876',{emissive:gold.clone(),emissiveIntensity:.2,roughness:.5}),[0,1.47,-.02],[1,1,1],'TreeStar');g.userData.star={mesh:star,base:gold};
  for(const[x,z,size,turn]of[[.44,.30,.55,.5],[-.30,.44,.45,-.3]]){const gift=new T.Group();gift.position.set(x,.10*size,z);gift.rotation.y=turn;gift.scale.setScalar(size);g.add(gift);giftBoxMeshes(gift,s);}
 }else if(id==='gift'){
  a.root.add(g);giftBoxMeshes(g,s);
 }else if(id==='santaHat'){
  a.bones[5].add(g);g.add(addSantaHat(a.bones[5],s,a.headOrigin,a.headSurface));
 }
 g.traverse(o=>facetMesh(o,s.filter==='lowpoly'));
 return g;
}
function entry(a){let e=cache.get(a);if(!e){e={props:new Map(),hidden:[],active:false};cache.set(a,e);}return e;}
function prop(a,e,id){if(!e.props.has(id))e.props.set(id,create(a,id));const g=e.props.get(id);g.visible=true;return g;}
function hide(a,e,names){for(const name of names){const o=a.root.getObjectByName(name);if(o){e.hidden.push([o,o.visible]);o.visible=false;}}}
function restore(e){for(const g of e.props.values())g.visible=false;for(const[o,visible]of e.hidden)o.visible=visible;e.hidden=[];if(e.pom)e.pom.rotation.set(0,0,0);}
export function resetChristmasMotion(a){const e=cache.get(a);if(!e||!e.active)return;restore(e);e.active=false;}
// Character-relative targets follow the rig's support elevation.
const point=(a,x,y,z)=>a.bones[0].localToWorld(new T.Vector3(x,y,z));
function glow(light,k){const m=light.mesh.material;m.color.copy(light.base).multiplyScalar(.70+.30*k).lerp(white,.18*k);if(m.emissive)m.emissiveIntensity=.08+.92*k;}

export function poseChristmas(a,motion,t){
 if(!christmasMotions.has(motion)){resetChristmasMotion(a);return false;}
 const e=entry(a),b=a.bones,state=a.root.userData.pixelPals.state,p=t*Math.PI/3,s=Math.sin(p),shift=(1.54/5.2)*(state.legs-1);
 restore(e);e.active=true;
 if(motion==='santaJingle'&&!state.santaHat&&a.headSurface){hide(a,e,['Accessory-hat','Accessory-sleepCap','Accessory-spaceHelmet','Accessory-whippedCream']);prop(a,e,'santaHat');}
 if(!e.pomChecked||motion==='santaJingle'&&!e.pom){e.pom=a.root.getObjectByName('SantaHatPom')??null;e.pomChecked=true;}
 const swing=(z,x=0)=>{if(e.pom)e.pom.rotation.set(x,0,z);};
 if(motion==='snowDay'){
  const snow=prop(a,e,'snow'),u=t/6;prop(a,e,'snowman');
  for(const f of snow.userData.flakes){const k=(((u*f.turns+f.phase)%1)+1)%1,fade=smooth(k,0,.06)*(1-smooth(k,.93,1));f.mesh.position.set(f.x+f.sway*Math.sin((u*2+f.phase)*Math.PI*2),3.35-k*3.45,f.z);f.mesh.scale.setScalar(Math.max(.0001,f.size*fade));f.mesh.rotation.set(k*Math.PI*4,f.phase*6+k*Math.PI*2,0);}
  b[5].rotation.x-=.15+.03*Math.sin(p*2);b[5].rotation.z+=.05*s;b[1].position.x+=.03*s;b[2].rotation.z+=.04*s;b[1].position.y+=.012*(1-Math.cos(p*2));
  b[7].rotation.z+=.85+.10*Math.sin(p*2);b[11].rotation.z-=.85+.10*Math.sin(p*2+.8);swing(.12*Math.sin(p-.6));
 }else if(motion==='santaJingle'){
  const tilt=Math.sin(p*2);
  b[5].rotation.z+=.15*tilt;b[2].rotation.z-=.05*tilt;b[1].position.y+=.028*(1-Math.cos(p*4));
  b[7].rotation.z+=.40+.22*tilt;b[11].rotation.z-=.40-.22*tilt;swing(.60*Math.sin(p*2-.9),.18*Math.sin(p*4-.6));
 }else if(motion==='treeTwinkle'){
  const tree=prop(a,e,'tree'),yaw=-.42,bounce=.018*(1-Math.cos(p*4)),apart=.5+.5*Math.cos(p*6);hide(a,e,['Accessory-giftBox']);
  tree.userData.bulbs.forEach((bulb,i)=>{const k=Math.max(0,Math.sin(p*3+i*2.39))**2;glow(bulb,k);bulb.mesh.scale.setScalar(.040*(1+.30*k));});
  const pulse=.5+.5*Math.sin(p*6);glow(tree.userData.star,.35+.45*pulse);tree.userData.star.mesh.scale.setScalar(1+.07*pulse);
  b[1].rotation.y+=yaw;b[1].position.y+=bounce;b[5].rotation.x-=.10;b[5].rotation.z+=.04*Math.sin(p*2);swing(.14*Math.sin(p*2-.7));
  a.root.updateMatrixWorld(true);
  for(const[index,side]of[[7,1],[11,-1]]){const v=new T.Vector3(side*(.055+.13*apart),.66+shift+bounce,.34).applyAxisAngle(axisY,yaw);hand(a,index,point(a,v.x,v.y,v.z));}
 }else if(motion==='giftHop'){
  const h=.5-.5*Math.cos(p*3),lift=h*.26,gift=prop(a,e,'gift');hide(a,e,['Accessory-giftBox']);
  b[1].position.y+=lift;b[15].rotation.x-=h*.23;b[18].rotation.x-=h*.23;b[5].rotation.z+=.05*Math.sin(p*3);b[5].rotation.x-=.04*h;swing(.32*Math.sin(p*3-.8),.20*h);
  a.root.updateMatrixWorld(true);
  gift.position.copy(a.root.worldToLocal(point(a,0,.53+shift+lift+.03*h,.52)));gift.rotation.set(.06*Math.sin(p*3),0,.07*Math.sin(p*3+.5));a.root.updateMatrixWorld(true);
  for(const[index,side]of[[7,1],[11,-1]])hand(a,index,gift.localToWorld(new T.Vector3(side*.155,-.02,.02)),[side,-.5,.3]);
 }
 a.root.updateMatrixWorld(true);return true;
}
