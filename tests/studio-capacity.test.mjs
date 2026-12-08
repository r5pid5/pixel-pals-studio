import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../dist/avatar.js';
import {readProject,maxStudioActors} from '../dist/project-io.js';

const projectFile=(actors)=>{const data=JSON.stringify({format:'pixel-pals',version:1,state:defaults,studio:{enabled:true,actors}});return{name:'stage.json',size:data.length,text:async()=>data};};
const friend=(i,x=0)=>({state:{...defaults,name:'친구'+(i+1)},x,z:0,angle:0,scale:.82,motion:'float',speed:1});

test('a studio stage holds ten friends, and projects with ten open again',async()=>{
 assert.equal(maxStudioActors,10);
 const ten=Array.from({length:10},(_,i)=>friend(i,-3.9+i*.86));
 const opened=await readProject(projectFile(ten));
 assert.equal(opened.studio.actors.length,10);
 assert.equal(opened.studio.actors[9].state.name,'친구10');
});

test('an eleventh friend or a position past the ±4 stage edge is refused',async()=>{
 await assert.rejects(readProject(projectFile(Array.from({length:11},(_,i)=>friend(i)))));
 await assert.rejects(readProject(projectFile([friend(0,4.2)])));
 const edge=await readProject(projectFile([friend(0,-4),friend(1,4)]));
 assert.deepEqual(edge.studio.actors.map(a=>a.x),[-4,4]);
});
