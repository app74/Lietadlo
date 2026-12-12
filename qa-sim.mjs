import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
class Element {
  constructor(id=''){this.id=id;this.style={};this.events={};this.dataset={};this.children=[];this.textContent='';this.innerHTML='';this.classList={add(){},remove(){},toggle(){},contains(){return false}}}
  addEventListener(n,f){(this.events[n]??=[]).push(f)}
  removeEventListener(){}
  click(){this.dispatch('click')}
  dispatch(n,e={}){for(const f of this.events[n]??[])f({preventDefault(){},stopPropagation(){},target:this,currentTarget:this,...e})}
  appendChild(e){this.children.push(e);return e}
  append(...e){this.children.push(...e)}
  setAttribute(){}
  setPointerCapture(){}
  releasePointerCapture(){}
  getBoundingClientRect(){return {width:1024,height:768,left:0,top:0}}
  querySelector(q){return query(q)}
  querySelectorAll(q){return this.children.length ? this.children : queryAll(q)}
}
const html=await fs.readFile('dist/index.html','utf8');
const parts=[...html.matchAll(/<([\w-]+)([^<>]*?)>/g)].map(([,tag,at])=>{
  const id=at.match(/\bid=["']([^"']+)/)?.[1];const e=new Element(id);e.cls=(at.match(/\bclass=["']([^"']+)/)?.[1]??'').split(/\s+/g);e.tag=tag;
  for(const [,key,value] of at.matchAll(/data-([\w-]+)=["']([^"']*)/g))e.dataset[key]=value;
  return e;
});
function queryAll(q){const sel=q.split(/\s+/).at(-1);if(sel.startsWith('button')&&q.includes('level'))return parts.filter(e=>e.tag==='button'&&e.dataset.level);if(sel.startsWith('#'))return parts.filter(e=>e.id===sel.slice(1));if(sel.startsWith('.'))return parts.filter(e=>e.cls.includes(sel.slice(1)));if(sel.startsWith('['))return parts.filter(e=>Object.keys(e.dataset).some(k=>sel.includes('data-'+k)));return parts.filter(e=>e.tag===sel);}
const dummy=new Map();
function query(id){const exists=queryAll(id)[0];if(exists)return exists;if(!dummy.has(id))dummy.set(id,new Element(id));return dummy.get(id)}
const win=new Element('window');
win.innerWidth=1024;win.innerHeight=768;win.devicePixelRatio=1;
globalThis.window=win;
// Audio stub for Node.js environment (no browser AudioContext available)
class AudioStub {
  createOscillator(){return {type:'',frequency:{value:0},connect(){},start(){}};}
  createGain(){return {gain:{value:0},connect(){}};}
}
const audioStub = AudioStub;
globalThis.window.AudioContext=audioStub;
globalThis.document=Object.assign(new Element('document'),{getElementById:id=>query('#'+id),querySelector:query,querySelectorAll:queryAll,createElement:n=>new Element(n),body:new Element('body'),head:new Element('head')});
globalThis.localStorage={getItem(){return null},setItem(){}};
let now=0,frames=[];
globalThis.requestAnimationFrame=win.requestAnimationFrame=f=>{frames.push(f);return frames.length};
globalThis.performance={now:()=>now};
let code=await fs.readFile('dist/game.js','utf8');
const root=pathToFileURL(resolve('dist')).href;
const lib=root+'/three.module.min.js';
code=code.replace(/import \* as THREE from ['"]\.\/three\.module\.min\.js['"];?/, "import * as REAL from '"+lib+"'; const THREE={...REAL,WebGLRenderer:class {constructor(){this.domElement=new (window.constructor)('canvas');this.shadowMap={};} setSize(){}setPixelRatio(){}render(){}setAnimationLoop(f){const cycle=(t)=>{f(t);requestAnimationFrame(cycle)};requestAnimationFrame(cycle)}setClearColor(){}}};");
code=code.replace(/(from ['"])\.\//g,'$1'+root+'/');
await fs.writeFile('qa-app.mjs',code);
await import('./qa-app.mjs');
document.dispatch('DOMContentLoaded');window.dispatch('load');
function frame(count=1){for(let i=0;i<count;i++){now+=1000/60;const work=frames;frames=[];for(const f of work)f(now);}}
function snap(){return window.canyonTest.snapshot()}
assert.equal(snap().mode,'menu');
console.log(JSON.stringify(snap()).slice(0,900));
const startButton=query('#start-btn'), next=query('#next-btn'), menu=query('#menu-btn'), retry=query('#retry-btn');
const key=(type,code)=>document.dispatch(type,{code,repeat:false});
function play(autoSteer=true){
  for(let n=0;n<12000&&snap().mode==='play';n++){
    const s=snap(),p=s.player,cp=s.checkpoints.find(c=>c.z>=p.z);
    const current={
      KeyD:autoSteer&&cp&&p.x>cp.x+1.5,KeyA:autoSteer&&cp&&p.x<cp.x-1.5,
      KeyW:autoSteer&&cp&&p.y<cp.y-1.5,KeyS:autoSteer&&cp&&p.y>cp.y+1.5
    };
    if(autoSteer)for(const [k,on] of Object.entries(current))key(on?'keydown':'keyup',k);
    frame();
  }
  for(const k of ['KeyW','KeyS','KeyA','KeyD'])key('keyup',k);
  return snap();
}
startButton.click();frame(12);
assert.equal(snap().level,1);assert.equal(snap().gates.total,12); // Single route: 12 gates total
const z=snap().player.z;key('keydown','KeyP');assert.equal(snap().mode,'paused');frame(30);assert.equal(snap().player.z,z);key('keydown','KeyP');
for(let level=1;level<=5;level++){ // Single route - all levels use same route (i=0)
  const result=play();
  assert.equal(result.mode,'success',JSON.stringify(result));assert.equal(result.level,level);assert.equal(result.gates.passed,Math.ceil(12*.6)); // Fixed target: 8 z 12 brán
  console.log('Level',level,'completed',result.gates.passed+'/'+result.gates.total);
  if(level<5){next.click();assert.equal(snap().mode,'play');assert.equal(snap().player.z,0);assert.equal(snap().health,3);} // Restart same level for single route
}
assert.equal(next.style.display,'none');menu.click();assert.equal(snap().mode,'menu');
const fifth=queryAll('.level-buttons button[data-level]')[4];fifth.click();startButton.click();assert.equal(snap().level,5);
key('keydown','KeyS');const failed=play(false);key('keyup','KeyS');assert.equal(failed.mode,'fail');
retry.click();assert.equal(snap().health,3);assert.equal(snap().player.z,0);
console.log('Pause, route selection, collision/failure, restart, and all five stages verified.');
const mouseButton=document.body.children.find(e=>e.id==='mouse-mode');
const canvas=query('#game-container').children.find(e=>e.id==='canvas');
assert.ok(mouseButton&&canvas);
mouseButton.click(); let prior=snap().player;
canvas.dispatch('pointermove',{pointerType:'mouse',clientX:790,clientY:235});
frame(20); let motion=snap().player;
assert(motion.x<prior.x-2); assert(motion.y>prior.y+2);
const baseline=motion.z; frame(10); const natural=snap().player.z-baseline;
canvas.dispatch('pointerdown',{pointerType:'mouse',button:0}); const bz=snap().player.z;
frame(10); assert(snap().player.z-bz>natural*1.35);
window.dispatch('pointerup',{pointerType:'mouse',button:0});
canvas.dispatch('pointerleave',{pointerType:'mouse'});
frame(45);const settled=snap().player.x;frame(10);assert(Math.abs(snap().player.x-settled)<.12);
key('keydown','KeyP');assert.equal(snap().mode,'paused');
const still=snap().player;
canvas.dispatch('pointermove',{pointerType:'mouse',clientX:100,clientY:100});frame(15);assert.deepEqual(snap().player,still);
key('keydown','KeyP');
mouseButton.click();const disabled=snap().player.x;
canvas.dispatch('pointermove',{pointerType:'mouse',clientX:990,clientY:400});frame(25);assert(Math.abs(snap().player.x-disabled)<.12);
console.log('Mouse direction, click boost, release, pause, and off switch verified.');
