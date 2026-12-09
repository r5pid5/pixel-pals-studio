import test from 'node:test';
import assert from 'node:assert/strict';
const context=new Proxy({},{get:()=>()=>({addColorStop(){}})});globalThis.document={createElement(){return{width:0,height:0,getContext:()=>context};}};
const T=await import('../dist/vendor/three.module.js');
const {defaults,buildAvatar,disposeAvatar,collectModel}=await import('../dist/avatar.js');
const {accessoryOptions,accessoryPatch,accessorySelected,clearAccessories}=await import('../dist/accessories.js');
const {validateState}=await import('../dist/mmd.js');
const {paintsFaceOnly}=await import('../dist/colors.js');
const {sourceModel}=await import('../dist/source-base.js');
const {characterHead}=await import('../dist/head-sculpt.js');
const items=accessoryOptions.filter(a=>a.key==='eyePatch');
const centerOf=(a,name)=>{a.root.updateMatrixWorld(true);const o=a.root.getObjectByName(name);assert.ok(o,name);return new T.Box3().setFromObject(o).getCenter(new T.Vector3());};

test('fifteen eye patches: left, right, both eyes and bandages',()=>{
 assert.equal(items.length,15);
 assert.deepEqual([...new Set(items.map(a=>a.value))],['oval','triangle','square','medical','bandage','wrap','blindfold']);
 assert.deepEqual(items.filter(a=>a.styleValue==='both').map(a=>a.id),['eyepatch-medical-both','eyepatch-wrap-both','eyepatch-blindfold-both']);
 for(const a of items){
  const s={...defaults,...accessoryPatch(a)};assert.ok(accessorySelected(s,a));assert.equal(accessoryPatch(a,false).eyePatch,'none');
  const avatar=buildAvatar(s),group=avatar.root.getObjectByName('Accessory-eyePatch');assert.ok(group,a.id);
  let meshes=0;group.traverse(o=>{if(o.isMesh)meshes++;});assert.ok(meshes>=1,a.id);
  disposeAvatar(avatar);
 }
 assert.equal(clearAccessories.eyePatch,'none');
});

test('left patches sit on the screen-left eye (x<0), right ones on the other',()=>{
 for(const style of['oval','triangle','square','medical']){
  const left=buildAvatar({...defaults,eyePatch:style,eyePatchSide:'left'}),right=buildAvatar({...defaults,eyePatch:style,eyePatchSide:'right'});
  assert.ok(centerOf(left,'EyePatchPadL').x<-.2,style);assert.ok(centerOf(right,'EyePatchPadR').x>.2,style);
  assert.equal(left.root.getObjectByName('EyePatchPadR'),undefined);
  disposeAvatar(left);disposeAvatar(right);
 }
});

test('patches follow eye spacing, height and size, and those changes rebuild the patch',()=>{
 const base=buildAvatar({...defaults,eyePatch:'oval',eyePatchSide:'left'}),wide=buildAvatar({...defaults,eyePatch:'oval',eyePatchSide:'left',eyeSpacing:1.4,eyeY:.25});
 const a=centerOf(base,'EyePatchPadL'),b=centerOf(wide,'EyePatchPadL');
 assert.ok(b.x<a.x-.08,'wider eyes move the patch outward');assert.ok(b.y<a.y-.05,'lower eyes move the patch down');
 disposeAvatar(base);disposeAvatar(wide);
 assert.equal(paintsFaceOnly('eyeSpacing',defaults),true);
 for(const key of['eyeSpacing','eyeY','eyeSize'])assert.equal(paintsFaceOnly(key,{...defaults,eyePatch:'square'}),false,key);
 assert.equal(paintsFaceOnly('eyeTilt',{...defaults,eyePatch:'square'}),true);
});

test('pads and bands stay outside the skull on every style',()=>{
 const origin=sourceModel.bones[5].position.map(v=>v/5.2),{surface}=characterHead(defaults,origin,.10),v=new T.Vector3();
 for(const a of items){
  const avatar=buildAvatar({...defaults,...accessoryPatch(a)});avatar.root.updateMatrixWorld(true);let checked=0,inside=0;
  avatar.root.getObjectByName('Accessory-eyePatch').traverse(o=>{if(!o.isMesh||o.parent.name==='EyePatchKnot')return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i+=3){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);const z=surface.front(v.x,v.y-.10);if(v.z>0&&z!==null){checked++;if(v.z<z-.004)inside++;}}});
  assert.ok(checked>20,a.id);assert.equal(inside,0,a.id);
  disposeAvatar(avatar);
 }
});

test('eye patches save, validate and export with the model',()=>{
 assert.throws(()=>validateState({...defaults,eyePatch:'monocle'},defaults));
 assert.throws(()=>validateState({...defaults,eyePatchSide:'up'},defaults));
 assert.throws(()=>validateState({...defaults,eyePatchColor:'black'},defaults));
 const kept=validateState({...defaults,eyePatch:'wrap',eyePatchSide:'both',eyePatchColor:'#f4efe6'},defaults);assert.equal(kept.eyePatch,'wrap');assert.equal(kept.eyePatchSide,'both');
 const plain=buildAvatar(defaults),dressed=buildAvatar({...defaults,eyePatch:'blindfold',eyePatchSide:'both'});
 assert.ok(collectModel(dressed).vertices.length>collectModel(plain).vertices.length);
 disposeAvatar(plain);disposeAvatar(dressed);
});
