import * as T from './vendor/three.module.js';
import {solidMesh,ball,lineTube} from './wearable-meshes.js';
import {hand,handCenter} from './social-motion.js';
import {lieOnBack} from './sleep-motion.js';
import {addSantaHat,giftBoxMeshes} from './christmas-parts.js';
import {facetMesh} from './surface.js';

export const christmasMotionNames={snowDay:'눈 내리는 날',santaJingle:'산타 모자 방울 딸랑',treeTwinkle:'트리 전구 반짝반짝',giftHop:'선물 들고 통통',snowDuck:'눈오리 만들기',treeDecorate:'트리 꾸미기 · 오너먼트 달기',snowAngel:'눈천사 만들기',snowballFight:'눈싸움',snowmanBuild:'눈사람 만들기',giftExchange:'선물 주고받기'};
export const christmasMotions=new Set(Object.keys(christmasMotionNames));
const cache=new WeakMap(),axisY=new T.Vector3(0,1,0),white=new T.Color('#ffffff');
const seeded=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b),lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp;
const loop=x=>((x%6)+6)%6,tiny=x=>Math.max(.0001,x);
const pulse=(x,a,b,c,d)=>smooth(x,a,b)*(1-smooth(x,c,d));
const pop=(x,a,b)=>{const k=smooth(x,a,b);return k*(1+.18*Math.sin(Math.PI*k));};
const materials=shading=>(color,options={})=>shading?new T.MeshStandardMaterial({color,roughness:.9,...options}):new T.MeshBasicMaterial({color,...(options.side?{side:options.side}:{})});
let prints=0;

// Three stacked cones with a star. Bulbs are optional so the same tree can be
// decorated by hand in the ornament motion.
const tiers=[[.52,.62,.22,'#7fa387'],[.42,.55,.585,'#8bad91'],[.30,.48,.93,'#97b79b']];
// Hanging spots: height, distance from the trunk, and how far the spot turns
// from the decorating friend toward the front of the tree.
const spots=[[.52,.285,.15],[.86,.225,.30],[1.14,.181,.20]];
function buildTree(g,material,bulbs){
 g.userData.bulbs=[];
 solidMesh(g,new T.CylinderGeometry(.07,.085,.22,8),material('#8a6c52'),[0,.11,0]);
 for(const[r,h,y,color]of tiers)solidMesh(g,new T.ConeGeometry(r,h,9),material(color),[0,y+h/2,0]);
 const colors=['#d9756d','#e9c66d','#8fb8d6','#f4ead3'];
 if(bulbs)for(let i=0;i<18;i++){const[r,h,y]=tiers[i%3],f=.14+.52*seeded(i+7),angle=i*2.39996,rr=r*(1-f)+.012,base=new T.Color(colors[i%4]),bulb=ball(g,material(colors[i%4],{emissive:base.clone(),emissiveIntensity:.1,roughness:.5}),[Math.cos(angle)*rr,y+f*h,Math.sin(angle)*rr],[.034,.034,.034],'TreeBulb');bulb.castShadow=false;bulb.userData.smoothAccessory=true;g.userData.bulbs.push({mesh:bulb,base});}
 const shape=new T.Shape();for(let i=0;i<10;i++){const angle=Math.PI/2+i*Math.PI/5,r=i%2?.048:.11,p=[Math.cos(angle)*r,Math.sin(angle)*r];i?shape.lineTo(...p):shape.moveTo(...p);}shape.closePath();
 const gold=new T.Color('#e9c876'),star=solidMesh(g,new T.ExtrudeGeometry(shape,{depth:.04,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:1}),material('#e9c876',{emissive:gold.clone(),emissiveIntensity:.2,roughness:.5}),[0,1.47,-.02],[1,1,1],'TreeStar');g.userData.star={mesh:star,base:gold};
}
// Three snowballs plus face, buttons, scarf and twig arms. Every piece has its
// own pivot so the building motion can grow them one after another.
function buildSnowman(g,material){
 const core=new T.Group();g.add(core);
 const body=material('#eef2f6'),coal=material('#4a4750'),carrot=material('#e0955a'),twig=material('#8a6c52'),wool=material('#c8706a');
 const balls=[[.26,.235],[.19,.60],[.14,.865]].map(([r,y])=>solidMesh(core,new T.IcosahedronGeometry(r,1),body,[0,y,0]));
 const part=y=>{const o=new T.Group();o.position.y=y;core.add(o);return o;},face=part(.865),buttons=part(.60),scarf=part(.752),arms=part(.62);
 for(const side of[-1,1]){ball(face,coal,[side*.047,.03,.122],[.016,.016,.012]);solidMesh(arms,lineTube([[side*.17,0,0],[side*.33,.12,.02],[side*.41,.23,.03]],.012,4),twig);solidMesh(arms,lineTube([[side*.33,.12,.02],[side*.40,.10,.05]],.009,2),twig);}
 const nose=solidMesh(face,new T.ConeGeometry(.024,.10,6),carrot,[0,-.003,.18]);nose.rotation.x=Math.PI/2;
 for(const y of[-.05,.03])ball(buttons,coal,[0,y,Math.sqrt(.19**2-y**2)+.004],[.017,.017,.012]);
 solidMesh(scarf,new T.TorusGeometry(.128,.032,6,14),wool).rotation.x=Math.PI/2;
 solidMesh(scarf,new T.CapsuleGeometry(.028,.10,2,6),wool,[.085,-.062,.105]).rotation.z=-.25;
 g.userData.snowman={core,balls,parts:[face,buttons,scarf,arms]};
}
// One six-second build: bottom ball, middle ball, head, details, then it
// melts so the loop can start again.
const snowGrowth=tau=>[smooth(tau,.10,1.20),pop(tau,2.00,2.50),pop(tau,3.50,4.00)];
function stageSnowman(g,tau){
 const{core,balls,parts}=g.userData.snowman,grow=snowGrowth(tau),gone=1-smooth(tau,5.62,5.95);
 balls.forEach((mesh,i)=>mesh.scale.setScalar(tiny(grow[i])));balls[0].position.y=.235*grow[0];balls[2].position.y=.865+.20*(1-smooth(tau,3.50,3.95));
 parts.forEach((part,i)=>part.scale.setScalar(tiny(pop(tau,4.20+i*.12,4.42+i*.12))));
 core.scale.set(tiny(Math.sqrt(gone)),tiny(gone),tiny(Math.sqrt(gone)));
}
// A small snow duck facing +z, sitting on the ground.
function buildDuck(g,material){
 const snow=material('#eef2f6'),beak=material('#e9a25c'),eye=material('#4a4750');
 ball(g,snow,[0,.05,0],[.062,.05,.085]);ball(g,snow,[0,.116,.046],[.043,.041,.043]);ball(g,snow,[0,.078,-.084],[.024,.022,.030]);
 solidMesh(g,new T.ConeGeometry(.018,.042,5),beak,[0,.108,.094]).rotation.x=Math.PI/2;
 for(const side of[-1,1])ball(g,eye,[side*.027,.130,.072],[.007,.007,.005]);
}
// Flat triangle fan on the ground plane, used for pressed-snow shapes.
function fan(parent,material,points){
 const positions=[];for(let i=0;i<points.length-1;i++)positions.push(0,0,0,points[i+1][0],0,points[i+1][1],points[i][0],0,points[i][1]);
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,material);mesh.receiveShadow=true;mesh.userData.smoothAccessory=true;parent.add(mesh);return mesh;
}

function create(a,id){
 const s=a.root.userData.pixelPals.state,g=new T.Group();g.name='MotionProp-'+id;g.userData.motionProp=true;
 const material=materials(s.shading);
 if(id==='snow'){
  // Each flake falls a whole number of times per six-second loop.
  a.root.add(g);const flake=new T.OctahedronGeometry(1,0),snow=material('#d3e2f0');g.userData.flakes=[];
  for(let i=0;i<46;i++){const mesh=solidMesh(g,flake,snow);mesh.castShadow=false;mesh.userData.smoothAccessory=true;g.userData.flakes.push({mesh,size:.024+.022*seeded(i),x:(seeded(i+50)-.5)*3.4,z:(seeded(i+100)-.5)*2.2+.1,turns:1+Math.floor(seeded(i+150)*2),phase:seeded(i+200),sway:.05+.07*seeded(i+250)});}
 }else if(id==='snowman'){
  a.root.add(g);g.position.set(-1.02,0,.22);g.rotation.y=.38;buildSnowman(g,material);
 }else if(id==='snowmanBuild'){
  a.root.add(g);buildSnowman(g,material);
 }else if(id==='tree'){
  a.root.add(g);g.position.set(-1.05,0,.15);buildTree(g,material,true);
  for(const[x,z,size,turn]of[[.44,.30,.55,.5],[-.30,.44,.45,-.3]]){const gift=new T.Group();gift.position.set(x,.10*size,z);gift.rotation.y=turn;gift.scale.setScalar(size);g.add(gift);giftBoxMeshes(gift,s);}
 }else if(id==='bareTree'){
  a.root.add(g);buildTree(g,material,false);
 }else if(id==='ornaments'){
  a.root.add(g);const colors=(a.socialSide??1)>0?['#d9756d','#e9c66d','#8fb8d6']:['#f4ead3','#c8706a','#9fc7b0'],cap=material('#d9b56a');
  g.userData.balls=colors.map(color=>{const o=new T.Group();g.add(o);ball(o,material(color,{roughness:.45}),[0,-.058,0],[.056,.056,.056]).userData.smoothAccessory=true;solidMesh(o,new T.CylinderGeometry(.016,.020,.030,6),cap,[0,-.004,0]);return o;});
 }else if(id==='duckMaker'){
  // Duck-shaped mold on two tong handles; the grips sit at (+-.078, .385, -.03).
  a.root.add(g);const yellow=material('#e9c66d'),grip=material('#d9756d');
  ball(g,yellow,[0,.060,0],[.076,.062,.100]);ball(g,yellow,[0,.130,.050],[.053,.049,.053]);ball(g,yellow,[0,.215,-.030],[.022,.022,.022]);
  solidMesh(g,new T.ConeGeometry(.020,.046,5),yellow,[0,.122,.110]).rotation.x=Math.PI/2;
  for(const side of[-1,1]){solidMesh(g,lineTube([[side*.050,.100,-.020],[side*.026,.215,-.030],[side*.075,.350,-.030]],.012,6),yellow);solidMesh(g,new T.CapsuleGeometry(.020,.070,2,6),grip,[side*.078,.385,-.030]);}
 }else if(id==='snowDucks'){
  a.root.add(g);g.userData.ducks=[0,1,2].map(()=>{const duck=new T.Group();g.add(duck);buildDuck(duck,material);return duck;});
 }else if(id==='snowball'){
  a.root.add(g);const snow=material('#eef2f6');g.userData.ball=solidMesh(g,new T.IcosahedronGeometry(1,1),snow);
  g.userData.bits=Array.from({length:7},()=>{const bit=solidMesh(g,new T.OctahedronGeometry(1,0),snow);bit.castShadow=false;return bit;});
 }else if(id==='snowPrint'){
  // Snow patch under the lying friend. The wing and skirt fans are measured
  // from the arm and leg sweep on first use.
  a.root.add(g);g.position.y=.010+.003*(prints++%6);
  g.userData.flat=color=>s.shading?new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide}):new T.MeshBasicMaterial({color,side:T.DoubleSide});
  const rim=[];for(let i=0;i<=18;i++){const angle=i/18*Math.PI*2,r=1+.05*Math.sin(i%18*2.3);rim.push([Math.cos(angle)*r,Math.sin(angle)*r]);}
  g.userData.patch=fan(g,g.userData.flat('#e9f0f7'),rim);g.userData.patch.position.y=-.006;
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
const place=(o,world)=>o.position.copy(o.parent.worldToLocal(world.clone()));
function glow(light,k){const m=light.mesh.material;m.color.copy(light.base).multiplyScalar(.70+.30*k).lerp(white,.18*k);if(m.emissive)m.emissiveIntensity=.08+.92*k;}
// Hand aiming that can fade in and out, so an arm leaves its rest pose and
// returns to it without a jump.
// Chibi arms may stretch a little toward a prop, but a target farther than
// `max` arm lengths from the shoulder is pulled back onto that limit.
function within(a,index,target,max){
 const arm=a.bones[index],start=arm.getWorldPosition(new T.Vector3()),size=arm.getWorldScale(new T.Vector3()).x;
 const limit=((a.bones[index+1].userData.restPosition.length()+a.bones[index+2].userData.restPosition.length())*max)*size,d=target.clone().sub(start),length=d.length();
 return length>limit?start.addScaledVector(d,limit/length):target;
}
function blendHand(a,index,target,weight,bend=1,max=1.4){
 if(weight<=.001)return;
 const chain=[a.bones[index],a.bones[index+1],a.bones[index+2]],before=chain.map(o=>[o.position.clone(),o.quaternion.clone()]);
 a.root.updateMatrixWorld(true);hand(a,index,within(a,index,target,max),bend);
 if(weight<.999)chain.forEach((o,i)=>{o.position.lerpVectors(before[i][0],o.position,weight);o.quaternion.copy(before[i][1].slerp(o.quaternion,weight));});
}

export function poseChristmas(a,motion,t){
 if(!christmasMotions.has(motion)){resetChristmasMotion(a);return false;}
 const e=entry(a),b=a.bones,state=a.root.userData.pixelPals.state,p=t*Math.PI/3,s=Math.sin(p),shift=(1.54/5.2)*(state.legs-1),side=a.socialSide??1,stage=a.christmasStage;
 restore(e);e.active=true;
 if(motion==='santaJingle'&&!state.santaHat&&a.headSurface){hide(a,e,['Accessory-hat','Accessory-sleepCap','Accessory-spaceHelmet','Accessory-whippedCream']);prop(a,e,'santaHat');}
 if(!e.pomChecked||motion==='santaJingle'&&!e.pom){e.pom=a.root.getObjectByName('SantaHatPom')??null;e.pomChecked=true;}
 const swing=(z,x=0)=>{if(e.pom)e.pom.rotation.set(x,0,z);};
 // The body turns and steps from its spot; body() gives points in that
 // turned frame, rig() brings stage points into the character's frame.
 let yaw=0,ox=0,oz=0;
 const turn=(angle,x=0,z=0)=>{yaw=angle;ox=x;oz=z;b[1].rotation.y+=angle;b[1].position.x+=x;b[1].position.z+=z;};
 const body=(x,y,z)=>point(a,ox+x*Math.cos(yaw)+z*Math.sin(yaw),y,oz-x*Math.sin(yaw)+z*Math.cos(yaw));
 const rig=world=>b[0].worldToLocal(world.clone());
 const face=(world,amount,approach)=>{a.root.updateWorldMatrix(true,false);a.root.updateMatrixWorld(true);const c=rig(world),D=Math.hypot(c.x,c.z)||1,hx=c.x/D,hz=c.z/D,ap=approach(D),full=Math.atan2(c.x,c.z);turn(full*amount,hx*ap,hz*ap);return{c,D,hx,hz,ap,full};};
 const squat=angle=>{const drop=(b[15].userData.restPosition.length()+b[16].userData.restPosition.length())*(1-Math.cos(angle));for(const i of[14,17]){b[i].rotation.x-=angle;b[i+1].rotation.x+=angle*2;b[i+2].rotation.x-=angle;}b[1].position.y-=drop;};
 const hopAt=(tau,start,length,height)=>height*Math.sin(Math.PI*clamp((tau-start)/length,0,1));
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
  const tree=prop(a,e,'tree'),twist=-.42,bounce=.018*(1-Math.cos(p*4)),apart=.5+.5*Math.cos(p*6);hide(a,e,['Accessory-giftBox']);
  tree.userData.bulbs.forEach((bulb,i)=>{const k=Math.max(0,Math.sin(p*3+i*2.39))**2;glow(bulb,k);bulb.mesh.scale.setScalar(.040*(1+.30*k));});
  const beat=.5+.5*Math.sin(p*6);glow(tree.userData.star,.35+.45*beat);tree.userData.star.mesh.scale.setScalar(1+.07*beat);
  b[1].rotation.y+=twist;b[1].position.y+=bounce;b[5].rotation.x-=.10;b[5].rotation.z+=.04*Math.sin(p*2);swing(.14*Math.sin(p*2-.7));
  a.root.updateMatrixWorld(true);
  for(const[index,sx]of[[7,1],[11,-1]]){const v=new T.Vector3(sx*(.055+.13*apart),.66+shift+bounce,.34).applyAxisAngle(axisY,twist);hand(a,index,point(a,v.x,v.y,v.z));}
 }else if(motion==='giftHop'){
  const h=.5-.5*Math.cos(p*3),lift=h*.26,gift=prop(a,e,'gift');hide(a,e,['Accessory-giftBox']);
  b[1].position.y+=lift;b[15].rotation.x-=h*.23;b[18].rotation.x-=h*.23;b[5].rotation.z+=.05*Math.sin(p*3);b[5].rotation.x-=.04*h;swing(.32*Math.sin(p*3-.8),.20*h);
  a.root.updateMatrixWorld(true);
  gift.position.copy(a.root.worldToLocal(point(a,0,.53+shift+lift+.03*h,.52)));gift.rotation.set(.06*Math.sin(p*3),0,.07*Math.sin(p*3+.5));a.root.updateMatrixWorld(true);
  for(const[index,sx]of[[7,1],[11,-1]])hand(a,index,gift.localToWorld(new T.Vector3(sx*.155,-.02,.02)),[sx,-.5,.3]);
 }else if(motion==='snowDuck'){
  // Three ducks in a row: bend, press the mold on the snow, lift, turn to the
  // next spot. Friends on the other side start half a duck later.
  const tau=loop(t+(side<0?.875:0)),making=tau<5.25,i=Math.min(2,Math.floor(tau/1.75)),u=making?tau/1.75-i:0,turns=[-.52,0,.52],base=side*.55,reach=.52;
  const f=base+(!making?lerp(turns[1],turns[0],smooth(tau,5.55,5.95)):lerp(turns[i],turns[i<2?i+1:1],smooth(u,.76,.98)));
  const down=making?pulse(u,.06,.28,.50,.72):0,press=making?pulse(u,.27,.33,.43,.50):0;
  turn(f);squat(.85*down);b[3].rotation.x+=.34*down;b[5].rotation.x-=.28*down;b[5].rotation.z+=.04*Math.sin(p*2);b[1].position.y+=hopAt(tau,5.28,.28,.06);swing(.16*Math.sin(p*2-.5));
  const maker=prop(a,e,'duckMaker'),ducks=prop(a,e,'snowDucks'),gone=1-smooth(tau,5.66,5.95);
  a.root.updateMatrixWorld(true);
  place(maker,body(0,.50+shift,.38).lerp(a.root.localToWorld(new T.Vector3(Math.sin(f)*reach,-.012*press,Math.cos(f)*reach)),down));maker.rotation.set(0,f,0);maker.scale.setScalar(1.45);
  ducks.userData.ducks.forEach((duck,j)=>{const angle=base+turns[j],made=(j<i||!making)?1:j===i?pop(u,.50,.62):0;duck.position.set(Math.sin(angle)*reach,0,Math.cos(angle)*reach);duck.rotation.y=angle;duck.scale.setScalar(tiny(1.85*made*gone));});
  a.root.updateMatrixWorld(true);
  for(const[index,sx]of[[7,1],[11,-1]])hand(a,index,maker.localToWorld(new T.Vector3(sx*.078,.385,-.03)),[sx,-.5,.3]);
 }else if(motion==='treeDecorate'){
  // Three ornaments each, hung low to high on this friend's side of the tree,
  // then a cheer. Two friends share the tree the studio puts between them.
  const shared=stage?.tree,tree=shared??prop(a,e,'bareTree'),balls=prop(a,e,'ornaments').userData.balls;
  const tau=loop(t+(side<0?.8:0)),hanging=tau<4.8,i=Math.min(2,Math.floor(tau/1.6)),u=hanging?tau/1.6-i:1,cheer=pulse(tau,4.85,5.00,5.55,5.75),gone=1-smooth(tau,5.66,5.95);
  if(!shared){tree.position.set(side*1.0,0,0);glow(tree.userData.star,.25+.30*(.5+.5*Math.sin(p*6))+.40*cheer);}
  a.root.updateMatrixWorld(true);
  const at=face(tree.getWorldPosition(new T.Vector3()),.74,D=>clamp(D-.85,0,.5)),index=at.c.x>0?7:11,sx=index===7?1:-1;
  const reach=hanging?smooth(u,.14,.46):0,lift=reach*(hanging?1-smooth(u,.56,.86):0);
  b[1].position.y+=.02*i*lift+.06*cheer*(.5-.5*Math.cos((tau-4.85)*Math.PI*2/.45));b[5].rotation.x-=(.04+.07*i)*lift+.10*cheer;b[3].rotation.x+=.06*lift;
  b[7].rotation.z+=1.75*cheer;b[11].rotation.z-=1.75*cheer;b[index===7?11:7].rotation.z-=sx*.14*lift;swing(.14*Math.sin(p*2-.6));
  a.root.updateMatrixWorld(true);
  const me=tree.worldToLocal(body(0,0,0)),toMe=Math.atan2(me.x,me.z),chest=body(sx*.10,.58+shift,.30);
  const spot=j=>{const[y,r,c]=spots[j],angle=toMe*(1-c);return tree.localToWorld(new T.Vector3(Math.sin(angle)*(r+.045),y,Math.cos(angle)*(r+.045)));};
  if(hanging){const target=chest.clone().lerp(spot(i),lift);target.y+=.03;blendHand(a,index,target,smooth(u,0,.12)*(1-smooth(u,.84,.98)));a.root.updateMatrixWorld(true);}
  const palm=handCenter(a,index);palm.y-=.02*a.root.getWorldScale(new T.Vector3()).x;
  balls.forEach((o,j)=>{
   const hung=!hanging||j<i||j===i&&u>=.46,held=hanging&&j===i&&!hung;
   if(!hung&&!held){o.scale.setScalar(.0001);return;}
   const since=hanging&&j===i?(u-.46)*1.6:9;
   place(o,hung?spot(j):palm);o.scale.setScalar(tiny((held?smooth(u,.02,.12):1)*gone));o.rotation.z=hung?.35*Math.exp(-since*3)*Math.sin(since*14)+.10*cheer*Math.sin(p*6+j*2):0;
  });
 }else if(motion==='snowAngel'){
  // Lying on the back, arms and legs sweep the snow three times per loop.
  const pose=k=>{const f=lieOnBack(a,t);b[7].rotation.z+=lerp(-.50,.62,k);b[11].rotation.z-=lerp(-.50,.62,k);b[14].rotation.z+=.34*k-.08;b[17].rotation.z-=.34*k-.08;a.root.updateMatrixWorld(true);return f;};
  const print=prop(a,e,'snowPrint'),tau=loop(t);
  if(!print.userData.wings){
   const read=()=>[7,11,14,17].map(index=>[b[index],b[index+2]].map(o=>print.worldToLocal(o.getWorldPosition(new T.Vector3()))));
   pose(0);print.updateWorldMatrix(true,false);const low=read();pose(1);const high=read(),flat=print.userData.flat('#cfdcea');
   print.userData.wings=low.map(([center,end],j)=>{
    const other=high[j][1],radius=Math.hypot(end.x-center.x,end.z-center.z)+(j<2?.12:.10),from=Math.atan2(end.z-center.z,end.x-center.x);let span=Math.atan2(other.z-center.z,other.x-center.x)-from;
    while(span>Math.PI)span-=Math.PI*2;while(span<-Math.PI)span+=Math.PI*2;
    const pad=Math.sign(span||1)*(j<2?.16:.30),points=[];for(let k=0;k<=9;k++){const angle=from-pad+(span+pad*2)*k/9;points.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);}
    const wing=fan(print,flat,points);wing.position.set(center.x,0,center.z);return wing;
   });
  }
  const f=pose(.5-.5*Math.cos(p*3+(side<0?Math.PI:0)));
  b[5].rotation.y+=side*(.12+.10*Math.sin(p));a.root.updateMatrixWorld(true);
  print.userData.patch.position.set(f.x,-.006,f.z);print.userData.patch.scale.set(f.radius*.92,1,f.radius*.92);
  const shown=smooth(tau,.15,1.60)*(1-smooth(tau,5.68,5.95));for(const wing of print.userData.wings)wing.scale.setScalar(tiny(shown));
 }else if(motion==='snowballFight'){
  // Scoop, wind up, throw. With a partner the two take turns three seconds
  // apart and flinch when the other's snowball lands.
  const partner=stage?.partner,at=face(partner??a.root.localToWorld(new T.Vector3(side*2.0,0,.35)),.72,()=>0);
  const tau=partner?loop(t+(stage.lead?0:3)):loop(t)%3,index=at.c.x>0?11:7,sx=index===7?1:-1,other=index===7?11:7;
  const scoop=pulse(tau,.05,.45,.75,1.05),wind=pulse(tau,.80,1.08,1.12,1.30),fling=pulse(tau,1.12,1.26,1.45,1.95);
  squat(.85*scoop);b[3].rotation.x+=.45*scoop-.16*wind+.20*fling;b[5].rotation.x-=.38*scoop;b[other].rotation.z-=sx*(.25+.45*wind);
  b[1].position.y+=.012*(1-Math.cos(p*4))+.05*pulse(tau,2.10,2.25,2.70,2.95)*(.5-.5*Math.cos((tau-2.1)*Math.PI*2/.3));swing(.18*Math.sin(p*2-.5));
  if(partner){const hit=pulse(tau,4.90,4.98,5.20,5.75);b[5].rotation.x-=.24*hit;b[3].rotation.x-=.12*hit;b[5].rotation.z+=.09*hit*Math.sin((tau-4.9)*26);b[7].rotation.z+=.75*hit;b[11].rotation.z-=.75*hit;b[1].position.y+=.035*hit;}
  a.root.updateMatrixWorld(true);
  const keys=[[sx*.30,.47+shift,.06],[sx*.20,.16,.30],[sx*.34,1.0+shift,-.20],[sx*.16,.93+shift,.42],[sx*.18,.55+shift,.36]].map(v=>body(...v));
  const grip=x=>keys[0].clone().lerp(keys[1],smooth(x,.05,.45)).lerp(keys[2],smooth(x,.75,1.08)).lerp(keys[3],smooth(x,1.10,1.26)).lerp(keys[4],smooth(x,1.30,1.65));
  blendHand(a,index,grip(tau),smooth(tau,.02,.20)*(1-smooth(tau,1.60,2.05)));a.root.updateMatrixWorld(true);
  const snow=prop(a,e,'snowball'),release=1.24,land=release+.68,size=a.root.getWorldScale(new T.Vector3()).x;
  const target=partner?point(a,at.c.x-at.hx*.24,.98+shift,at.c.z-at.hz*.24):point(a,at.c.x,.06,at.c.z);
  if(tau<release){place(snow.userData.ball,handCenter(a,index));snow.userData.ball.scale.setScalar(tiny(.07*smooth(tau,.30,.60)));}
  else if(tau<land){const k=(tau-release)/.68,flying=grip(release).lerp(target,k);flying.y+=.30*4*k*(1-k)*size;place(snow.userData.ball,flying);snow.userData.ball.scale.setScalar(.07);}
  else snow.userData.ball.scale.setScalar(.0001);
  const burst=(tau-land)/.45;
  snow.userData.bits.forEach((bit,j)=>{
   if(burst<0||burst>=1){bit.scale.setScalar(.0001);return;}
   const angle=j/7*Math.PI*2,away=new T.Vector3(Math.cos(angle),.6+.5*seeded(j+3),Math.sin(angle)).multiplyScalar((.08+.26*burst)*size);away.y-=.30*burst*burst*size;
   place(bit,target.clone().add(away));bit.scale.setScalar(tiny(.030*(1-burst)));bit.rotation.set(burst*5,j,0);
  });
 }else if(motion==='snowmanBuild'){
  // Sit and pat the bottom ball while it grows, stand for the middle, reach up for the head.
  const shared=stage?.snowman,man=shared??prop(a,e,'snowmanBuild'),tau=loop(t);
  if(!shared){man.position.set(side*.86,0,.36);man.scale.setScalar(1.35);stageSnowman(man,tau);}
  a.root.updateMatrixWorld(true);
  // The friends stay a head's width apart: the snowman stands in front of
  // them and the head stays upright while the body leans to it.
  const at=face(man.getWorldPosition(new T.Vector3()),.76,D=>clamp(D-.95,0,.5));
  const grow=snowGrowth(tau),w1=smooth(tau,1.75,2.05),w2=smooth(tau,3.30,3.60),work=smooth(tau,0,.25)*(1-smooth(tau,4.25,4.55)),low=(1-w1)*work,mid=w1*(1-w2)*work,high=w2*work,cheer=pulse(tau,4.70,4.85,5.40,5.58);
  b[1].position.y-=(.175+shift*.6)*low;for(const leg of[14,17]){b[leg].rotation.x-=1.22*low;b[leg+1].rotation.x+=.22*low;}b[3].rotation.x+=.08*low+.10*mid;b[5].rotation.x-=.06*low+.08*mid+.08*high+.08*cheer;
  b[1].position.y+=.06*cheer*(.5-.5*Math.cos((tau-4.7)*Math.PI*2/.44));b[7].rotation.z+=1.70*cheer;b[11].rotation.z-=1.70*cheer;swing(.16*Math.sin(p*2-.5));
  a.root.updateMatrixWorld(true);
  if(work>.001){
   const ratio=man.getWorldScale(new T.Vector3()).x/a.root.getWorldScale(new T.Vector3()).x;
   const stops=[[.235*grow[0],Math.max(.10,.26*grow[0])],[.60,Math.max(.10,.19*Math.min(1,grow[1]))],[.865,Math.max(.09,.14*Math.min(1,grow[2]))]].map(([y,r])=>({c:rig(man.localToWorld(new T.Vector3(0,y,0))),r:r*ratio}));
   for(const[index,sx]of[[7,1],[11,-1]]){
    const pat=.05*(.5+.5*Math.sin(p*12+(sx>0?0:Math.PI))),target=new T.Vector3();
    [1-w1,w1*(1-w2),w2].forEach((weight,k)=>{const{c,r}=stops[k],out=r*.75+pat;target.addScaledVector(new T.Vector3(c.x-at.hx*out+at.hz*sx*.12,c.y+r*.45,c.z-at.hz*out-at.hx*sx*.12),weight);});
    blendHand(a,index,b[0].localToWorld(target),work);
   }
  }
 }else if(motion==='giftExchange'){
  // One friend gives a present, the other catches it and hugs it in; three
  // seconds later the roles swap. Alone, the present is offered and drawn back.
  const partner=stage?.partner,gift=prop(a,e,'gift');hide(a,e,['Accessory-giftBox']);
  const at=face(partner??a.root.localToWorld(new T.Vector3(side*1.2,0,.3)),.72,D=>partner?clamp((D-1.85)/2,0,.9):0),gap=at.D-2*at.ap,y=.56+shift;
  // A point between the two friends: s along the line from this body, h high, l to this friend's left.
  const line=(along,h,l=0)=>point(a,at.hx*(at.ap+along)+at.hz*l,h,at.hz*(at.ap+along)-at.hx*l);
  // The friends keep a head's width between them and arms stay short, so the
  // present is held out, tossed the short gap, caught and hugged in. x is the
  // giver's clock; the result is [distance from the giver, height].
  const near=.34,far=Math.max(near,Math.min(.52,gap/2-.02));
  const path=x=>{const k=clamp((x-1.5)/.4,0,1);return[x<1.5?lerp(near,far,smooth(x,.60,1.40)):x<1.9?lerp(far,gap-far,k):lerp(gap-far,gap-near,smooth(x,1.90,2.40)),y+.20*Math.sin(Math.PI*k)];};
  let mine=1,theirs=0,size=1,spot,arrive=null,joy=0,lean=0;
  if(!partner){const x=loop(t)%3;lean=pulse(x,.50,1.30,1.80,2.60);spot=[lerp(near,far,lean),y];joy=hopAt(x,1.35,.40,.04);}
  else{
   const x=loop(t+(stage.lead?0:3));
   if(x<3){spot=path(x);size=pop(x,.10,.40)*(1-smooth(x,2.55,2.80));mine=smooth(x,.05,.40)*(1-smooth(x,1.50,1.80));lean=pulse(x,.60,1.40,1.55,1.95);joy=hopAt(x,2.15,.40,.04);}
   else{const h=x-3,[s,height]=path(h);spot=[near,y];size=0;mine=0;theirs=smooth(h,.90,1.40)*(1-smooth(h,2.70,2.98));arrive=h<1.9?[far,y]:[gap-s,height];lean=pulse(h,.90,1.40,1.95,2.40);joy=hopAt(h,2.45,.40,.05);}
  }
  b[3].rotation.x+=.15*lean;b[5].rotation.x-=.13*lean;b[1].position.y+=.012*(1-Math.cos(p*4))+joy;b[5].rotation.z+=.04*Math.sin(p*2);swing(.16*Math.sin(p*2-.5));
  a.root.updateMatrixWorld(true);
  gift.visible=size>0;place(gift,line(spot[0],spot[1]));gift.rotation.set(0,at.full,0);gift.scale.setScalar(tiny(size));a.root.updateMatrixWorld(true);
  for(const[index,sx]of[[7,1],[11,-1]]){
   if(mine>.001)blendHand(a,index,gift.localToWorld(new T.Vector3(sx*.15,-.02,-.07)),mine,[sx,-.5,.3]);
   else if(arrive)blendHand(a,index,line(arrive[0]-.07,arrive[1]-.02,sx*.15),theirs,[sx,-.5,.3]);
  }
 }
 a.root.updateMatrixWorld(true);return true;
}

// Shared props for the studio stage. Friends who decorate or build together
// get one tree or snowman between them; friends who trade presents or throw
// snowballs get their nearest partner. Actors: {avatar,motion,x,z,scale}.
export function createChristmasStage(){const g=new T.Group();g.name='ChristmasStage';g.userData.motionProp=true;g.visible=false;return g;}
export function arrangeChristmasStage(stage,actors,t,{shading=true,lowpoly=false}={}){
 for(const actor of actors)actor.avatar.christmasStage=null;
 stage.visible=false;
 const key=shading+'|'+lowpoly,busy=motion=>actors.filter(actor=>actor.motion===motion),far=(m,n)=>Math.hypot(m.x-n.x,m.z-n.z);
 const share=(motion,name,build,front,size=1)=>{
  let object=stage.userData[name];if(object)object.visible=false;
  const group=busy(motion);let best=null;
  for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){const d=far(group[i],group[j]);if(d<=2.6&&(!best||d<best.d))best={d,pair:[group[i],group[j]]};}
  if(!best)return null;
  if(!object||object.userData.key!==key){
   if(object){stage.remove(object);object.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
   object=new T.Group();object.name='MotionProp-shared-'+name;build(object,materials(shading));object.traverse(o=>facetMesh(o,lowpoly));object.userData.key=key;stage.add(object);stage.userData[name]=object;
  }
  const[m,n]=best.pair;object.visible=true;stage.visible=true;object.position.set((m.x+n.x)/2,0,(m.z+n.z)/2+front);object.scale.setScalar((m.scale+n.scale)/2*size);object.updateMatrixWorld(true);
  for(const actor of group)if(Math.hypot(actor.x-object.position.x,actor.z-object.position.z)<=1.5)actor.avatar.christmasStage={[name]:object};
  return object;
 };
 const tree=share('treeDecorate','tree',(g,material)=>buildTree(g,material,false),.10);
 if(tree)glow(tree.userData.star,.25+.30*(.5+.5*Math.sin(t*Math.PI*2))+.40*pulse(loop(t),4.85,5.00,5.55,5.75));
 const man=share('snowmanBuild','snowman',buildSnowman,.30,1.35);
 if(man)stageSnowman(man,loop(t));
 for(const[motion,limit]of[['giftExchange',2.4],['snowballFight',4.5]]){
  const group=busy(motion);
  for(const actor of group){
   let best=null;for(const other of group)if(other!==actor){const d=far(actor,other);if(d<=limit&&(!best||d<best.d))best={d,other};}
   if(best)actor.avatar.christmasStage={partner:new T.Vector3(best.other.x,0,best.other.z),lead:actor.x<best.other.x||actor.x===best.other.x&&actor.z<best.other.z};
  }
 }
}
