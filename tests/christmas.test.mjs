import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import * as T from '../dist/vendor/three.module.js';
import {defaults,buildAvatar,disposeAvatar,poseAvatar,resetPose,collectModel} from '../dist/avatar.js';
import {accessoryOptions,accessoryPatch,accessorySelected,clearAccessories} from '../dist/accessories.js';
import {applyAccessoryTransforms} from '../dist/accessory-transforms.js';
import {christmasMotions} from '../dist/christmas-motion.js';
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

test('four Christmas motions are listed, show their props, hide them again and stay out of model exports',()=>{
 assert.equal(christmasMotions.size,4);
 for(const motion of christmasMotions){assert.ok(motionNames[motion]);assert.ok(motionSymbols[motion]);assert.ok(enumRules.motion.includes(motion));}
 const a=buildAvatar({...defaults,clothing:'santa',hat:true}),baseline=collectModel(a).vertices.length;
 const expected={snowDay:['MotionProp-snow','MotionProp-snowman'],santaJingle:['MotionProp-santaHat'],treeTwinkle:['MotionProp-tree'],giftHop:['MotionProp-gift']};
 for(const motion of christmasMotions){
  for(const time of[0,.7,2.9,5.2]){poseAvatar(a,motion,time);finite(a);}
  for(const name of expected[motion])assert.ok(visible(a.root.getObjectByName(name)),motion+name);
  for(const other of christmasMotions)if(other!==motion)for(const name of expected[other]){const o=a.root.getObjectByName(name);assert.ok(!o||!visible(o),motion+' leaves '+name);}
  assert.equal(visible(a.root.getObjectByName('Accessory-hat')),motion!=='santaJingle');
  const left=(poseAvatar(a,motion,5.999),a.bones.map(b=>b.quaternion.clone())),right=(poseAvatar(a,motion,6.001),a.bones.map(b=>b.quaternion.clone()));left.forEach((q,i)=>assert.ok(q.angleTo(right[i])<.03,motion));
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
