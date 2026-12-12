import assert from 'node:assert/strict';
import * as THREE from './dist/three.module.min.js';
import { routes, center, buildTerrain } from './dist/terrain.js';
import { rockSurface } from './dist/rock-surface.js';

const { map, bumpMap } = rockSurface();
assert.equal(map.colorSpace, THREE.SRGBColorSpace);
for (const texture of [map, bumpMap]) {
  const {width,height,data}=texture.image;
  assert.equal(data.length,width*height*4);
  assert.equal(texture.wrapS,THREE.RepeatWrapping);
  assert.equal(texture.wrapT,THREE.RepeatWrapping);
  assert.ok(texture.version>0);
  assert.ok(new Set(data.filter((_, n) => n % 4 === 0)).size > 18);
  assert.ok(data.filter((_, n) => n % 4 === 3).every(a=>a===255));
}

for (const [level, route] of routes.entries()){
  const world = new THREE.Scene(), end = 471+level*92;
  const terrain=buildTerrain(world,level,end);
  let faces=0, walls=0, banks=0;
  terrain.traverse(o=>{
    if(!o.isMesh)return;
    const {position, normal, color, uv}=o.geometry.attributes;
    for(const a of [position,normal,color,uv].filter(Boolean)) assert(a.array.every(Number.isFinite));
    const idx=o.geometry.index;
    if(idx) assert(idx.array.every(i=>i<position.count));
    faces+=(idx?.count??position.count)/3;
    if(o.material.map){
      walls++;
      assert.equal(uv.count,position.count);
      const side=Math.sign(position.getX(0)-center(position.getZ(0),level));
      for(let j=0;j<position.count;j++){
        assert.ok(side*(position.getX(j)-center(position.getZ(j),level))>=route.half-3.001);
        assert.ok(Math.hypot(normal.getX(j),normal.getY(j),normal.getZ(j))>.999);
        if(j%3===0) assert.ok(-side*normal.getX(j)>=-.02 || normal.getY(j)>.5);
      }
    } else if(color) {
      banks++;
      assert.ok(color.count===position.count);
      for(let j=0;j<normal.count;j++)assert.ok(normal.getY(j)>.8);
    }
  });
  assert.equal(walls,2); assert.equal(banks,3);
  assert(faces>=10000&&faces<26000);
  console.log(route.name,faces+' triangles, clear flight corridor, valid wall normals and UVs');
}
