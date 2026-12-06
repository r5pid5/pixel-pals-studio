import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import * as T from '../dist/vendor/three.module.js';
import {defaults,buildAvatar,disposeAvatar,poseAvatar,resetPose,collectModel} from '../dist/avatar.js';
import {accessoryOptions,accessoryPatch,accessorySelected,clearAccessories} from '../dist/accessories.js';
import {applyAccessoryTransforms} from '../dist/accessory-transforms.js';
import {christmasMotions,createChristmasStage,arrangeChristmasStage} from '../dist/christmas-motion.js';
import {lyingMotions,sleepFootprint} from '../dist/sleep-motion.js';
import {motionNames,motionSymbols} from '../dist/motions.js';
import {enumRules} from '../dist/options.js';
import {exportPMX,validateState} from '../dist/mmd.js';
const context={clearRect(){},quadraticCurveTo(){},fillRect(){},drawImage(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},bezierCurveTo(){},clip(){},stroke(){},ellipse(){},fill(){},save(){},restore(){},translate(){},scale(){},rotate(){},createLinearGradient(){return{addColorStop(){}};},createRadialGradient(){return{addColorStop(){}};}};
globalThis.document={createElement(){return{width:0,height:0,getContext:()=>context};}};
const {Parser}=createRequire(import.meta.url)('../dist/vendor/mmdparser.cjs');
const parts=[['santa-hat','santaHat','SantaHat'],['rudolph','rudolph','Rudolph'],['scarf','scarf','Scarf'],['gift-box','giftBox','GiftBox']];
function finite(a){a.root.updateMatrixWorld(true);a.root.traverse(o=>{if(!o.isMesh)return;for(const attr of Object.values(o.geometry.attributes))assert.ok([...attr.array].every(Number.isFinite),o.name);});}
const visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};

test('four Christmas parts are selectable, grouped for placement, recolor and export',()=>{
 for(const[id,key,name]of parts){
  const option=accessoryOptions.find(a=>a.id===id);assert.ok(option,id);assert.equal(clearAccessories[key],false);
  const s=validateState({...defaults,...accessoryPatch(option)},defaults);assert.ok(accessorySelected(s,option));assert.equal(accessorySelected(defaults,option),false);
  for(const species of['cat','bunny','antler']){const a=buildAvatar({...s,species}),group=a.root.getObjectByName('Accessory-'+key);assert.ok(group,id+species);assert.ok(group.getObjectByName(name));finite(a);
   const before=group.position.clone();applyAccessoryTransforms(a,{...s,accessoryTransforms:{[key]:{x:.1,y:.05,scale:1.2,angle:10}}});assert.ok(Math.abs(group.position.x-before.x-.1)<1e-6);assert.ok(Math.abs(group.scale.x-1.2)<1e-6);disposeAvatar(a);}
  const a=buildAvatar(s),colored=[];a.root.getObjectByName('Accessory-'+key).traverse(o=>{if(o.material?.userData.colorSetting===key+'Color')colored.push(o);});assert.ok(colored.length,id);
  const pmx=exportPMX(a,s).bytes,parsed=new Parser().parsePmx(pmx.buffer.slice(pmx.byteOffset,pmx.byteOffset+pmx.byteLength),true);assert.equal(parsed.metadata.vertexCount,collectModel(a).vertices.length/3);disposeAvatar(a);
 }
 assert.throws(()=>validateState({...defaults,santaHat:'yes'},defaults));assert.throws(()=>validateState({...defaults,scarfColor:'red'},defaults));
});

test('ten Christmas motions are listed, show their props, hide them again and stay out of model exports',()=>{
 assert.equal(christmasMotions.size,10);
 for(const motion of christmasMotions){assert.ok(motionNames[motion]);assert.ok(motionSymbols[motion]);assert.ok(enumRules.motion.includes(motion));}
 const a=buildAvatar({...defaults,clothing:'santa',hat:true}),baseline=collectModel(a).vertices.length;
 const expected={snowDay:['MotionProp-snow','MotionProp-snowman'],santaJingle:['MotionProp-santaHat'],treeTwinkle:['MotionProp-tree'],giftHop:['MotionProp-gift'],snowDuck:['MotionProp-duckMaker','MotionProp-snowDucks'],treeDecorate:['MotionProp-bareTree','MotionProp-ornaments'],snowAngel:['MotionProp-snowPrint'],snowballFight:['MotionProp-snowball'],snowmanBuild:['MotionProp-snowmanBuild'],giftExchange:['MotionProp-gift']};
 for(const motion of christmasMotions){
  for(const time of[0,.7,2.9,5.2]){poseAvatar(a,motion,time);finite(a);}
  for(const name of expected[motion])assert.ok(visible(a.root.getObjectByName(name)),motion+name);
  for(const other of christmasMotions)if(other!==motion)for(const name of expected[other]){if(expected[motion].includes(name))continue;const o=a.root.getObjectByName(name);assert.ok(!o||!visible(o),motion+' leaves '+name);}
  assert.equal(visible(a.root.getObjectByName('Accessory-hat')),motion!=='santaJingle');
  const left=(poseAvatar(a,motion,5.999),a.bones.map(b=>b.quaternion.clone())),right=(poseAvatar(a,motion,6.001),a.bones.map(b=>b.quaternion.clone()));left.forEach((q,i)=>assert.ok(q.angleTo(right[i])<.03,motion));
  for(const side of[1,-1]){a.socialSide=side;const before=(poseAvatar(a,motion,5.999),a.bones.map(b=>[b.position.clone(),b.quaternion.clone()]));poseAvatar(a,motion,6.001);before.forEach(([position,q],i)=>{assert.ok(q.angleTo(a.bones[i].quaternion)<.03,motion+side);assert.ok(position.distanceTo(a.bones[i].position)<.01,motion+side);});}a.socialSide=undefined;
  poseAvatar(a,'float',1);for(const name of expected[motion])assert.equal(visible(a.root.getObjectByName(name)),false);assert.ok(visible(a.root.getObjectByName('Accessory-hat')));
  poseAvatar(a,motion,1);assert.equal(collectModel(a).vertices.length,baseline,motion);
 }
 poseAvatar(a,'snowDay',1);poseAvatar(a,'sleepSprawl',1);assert.equal(visible(a.root.getObjectByName('MotionProp-snow')),false);
 poseAvatar(a,'treeTwinkle',1);resetPose(a);assert.equal(visible(a.root.getObjectByName('MotionProp-tree')),false);
 disposeAvatar(a);
});

test('a worn Santa hat swings its pom in the jingle motion and rests afterwards; the hand-held gift yields to the motion gift',()=>{
 const a=buildAvatar({...defaults,santaHat:true,giftBox:true}),pom=a.root.getObjectByName('SantaHatPom');assert.ok(pom);
 poseAvatar(a,'santaJingle',.4);assert.equal(a.root.getObjectByName('MotionProp-santaHat'),undefined);const first=pom.rotation.z;poseAvatar(a,'santaJingle',1.1);assert.ok(Math.abs(pom.rotation.z-first)>.05);
 poseAvatar(a,'giftHop',.5);assert.equal(visible(a.root.getObjectByName('Accessory-giftBox')),false);assert.ok(visible(a.root.getObjectByName('MotionProp-gift')));
 const gift=a.root.getObjectByName('MotionProp-gift'),center=gift.getWorldPosition(new T.Vector3());for(const index of[9,13])assert.ok(a.bones[index].getWorldPosition(new T.Vector3()).distanceTo(center)<.45);
 poseAvatar(a,'wave',1);assert.equal(pom.rotation.z,0);assert.ok(visible(a.root.getObjectByName('Accessory-giftBox')));
 disposeAvatar(a);
});

test('the snow angel lies on the ground and is framed like the other lying motions',()=>{
 assert.ok(lyingMotions.has('snowAngel'));assert.ok(lyingMotions.has('sleepSprawl'));
 const a=buildAvatar(defaults);poseAvatar(a,'snowAngel',1);finite(a);
 const head=a.bones[5].getWorldPosition(new T.Vector3()),feet=a.bones[16].getWorldPosition(new T.Vector3());assert.ok(Math.abs(head.y-feet.y)<.45,'body lies flat');assert.ok(sleepFootprint(a)?.radius>.5);
 const print=a.root.getObjectByName('MotionProp-snowPrint');assert.equal(print.userData.wings.length,4);
 const arm=time=>(poseAvatar(a,'snowAngel',time),a.bones[9].getWorldPosition(new T.Vector3()));assert.ok(arm(0).distanceTo(arm(1))>.15,'arms sweep');
 assert.equal(visible(a.root.getObjectByName('MotionProp-sleepGrass')),false);
 poseAvatar(a,'wave',1);assert.ok(Math.abs(a.bones[5].getWorldPosition(new T.Vector3()).y-head.y)>.3,'stands up again');
 disposeAvatar(a);
});

test('two friends share one tree or snowman on the stage, trade a present and take turns throwing snowballs',()=>{
 const stage=createChristmasStage(),make=x=>{const avatar=buildAvatar(defaults),group=new T.Group();group.add(avatar.root);group.position.set(x,0,0);group.scale.setScalar(.82);group.updateMatrixWorld(true);avatar.socialSide=x<=0?1:-1;return{avatar,group,x,z:0,scale:.82};};
 const pair=[make(-.775),make(.775)],[left,right]=pair,world=o=>o.getWorldPosition(new T.Vector3());
 const pose=(motion,time)=>{arrangeChristmasStage(stage,pair.map(o=>({...o,motion})),time);for(const o of pair){poseAvatar(o.avatar,motion,time);finite(o.avatar);}};
 pose('treeDecorate',4.6);const tree=stage.userData.tree;assert.ok(visible(tree));assert.ok(Math.abs(tree.position.x)<1e-6);
 for(const o of pair){assert.equal(o.avatar.christmasStage.tree,tree);assert.equal(o.avatar.root.getObjectByName('MotionProp-bareTree'),undefined);
  for(const ball of o.avatar.root.getObjectByName('MotionProp-ornaments').userData.balls){const at=world(ball);assert.ok(Math.hypot(at.x-tree.position.x,at.z-tree.position.z)<.40,'ornament hangs on the shared tree');assert.ok(at.y>.3&&at.y<1.1);}}
 pose('snowmanBuild',1);const man=stage.userData.snowman;assert.ok(visible(man));assert.equal(visible(tree),false);
 for(const o of pair)for(const index of[9,13])assert.ok(world(o.avatar.bones[index]).distanceTo(man.position)<.75,'hands pat the bottom ball');
 assert.ok(world(left.avatar.bones[1]).x>left.x+.02&&world(right.avatar.bones[1]).x<right.x-.02,'friends step toward the snowman');
 pose('snowmanBuild',5);assert.ok(man.userData.snowman.balls.every(ball=>ball.scale.x>.95));assert.ok(man.userData.snowman.parts.every(part=>part.scale.x>.95));
 pose('giftExchange',1.7);assert.equal(left.avatar.christmasStage.lead,true);assert.equal(right.avatar.christmasStage.lead,false);
 const gift=left.avatar.root.getObjectByName('MotionProp-gift'),middle=world(gift);assert.ok(visible(gift));assert.ok(Math.abs(middle.x)<.12,'present is tossed across the middle');assert.equal(visible(right.avatar.root.getObjectByName('MotionProp-gift')),false);
 pose('giftExchange',1.2);for(const index of[9,13])assert.ok(world(left.avatar.bones[index]).distanceTo(world(gift))<.36,'the giver holds the present out');
 pose('giftExchange',2.3);for(const index of[9,13])assert.ok(world(right.avatar.bones[index]).distanceTo(world(gift))<.36,'the receiver catches it');
 pose('giftExchange',4.5);assert.ok(visible(right.avatar.root.getObjectByName('MotionProp-gift')));assert.equal(visible(gift),false);
 pose('snowballFight',1.6);const ball=world(left.avatar.root.getObjectByName('MotionProp-snowball').userData.ball);assert.ok(ball.x>left.x+.3&&ball.x<right.x,'snowball flies toward the partner');
 pose('snowballFight',4.6);const back=world(right.avatar.root.getObjectByName('MotionProp-snowball').userData.ball);assert.ok(back.x<right.x-.3&&back.x>left.x);
 const calm=(pose('snowballFight',4.5),left.avatar.bones[5].quaternion.clone());pose('snowballFight',5.05);assert.ok(calm.angleTo(left.avatar.bones[5].quaternion)>.1,'the friend who is hit flinches');
 for(const motion of['snowDuck','treeDecorate','snowAngel','snowballFight','snowmanBuild','giftExchange']){
  pose(motion,5.999);const before=pair.map(o=>o.avatar.bones.map(b=>[b.position.clone(),b.quaternion.clone()]));pose(motion,6.001);
  pair.forEach((o,k)=>before[k].forEach(([position,q],i)=>{assert.ok(q.angleTo(o.avatar.bones[i].quaternion)<.03,motion);assert.ok(position.distanceTo(o.avatar.bones[i].position)<.01,motion);}));
 }
 // Big chibi heads never bump and arms stretch at most 1.4 times while the friends work together.
 for(const motion of['snowDuck','treeDecorate','snowmanBuild','giftExchange','snowballFight'])for(let time=0;time<6;time+=.1){
  pose(motion,time);assert.ok(world(left.avatar.bones[5]).distanceTo(world(right.avatar.bones[5]))>1.30,motion+' heads apart at '+time.toFixed(1));
  for(const o of pair)for(const index of[8,12])assert.ok(o.avatar.bones[index].position.length()/o.avatar.bones[index].userData.restPosition.length()<1.41,motion+' arm length at '+time.toFixed(1));
 }
 arrangeChristmasStage(stage,pair.map(o=>({...o,motion:'float'})),0);assert.equal(visible(tree),false);assert.equal(visible(man),false);assert.equal(left.avatar.christmasStage,null);
 arrangeChristmasStage(stage,[{...left,motion:'treeDecorate'},{...right,motion:'float'}],0);assert.equal(left.avatar.christmasStage,null,'a lone decorator keeps their own tree');
 for(const o of pair)disposeAvatar(o.avatar);
});
