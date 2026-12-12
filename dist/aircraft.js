import * as THREE from './three.module.min.js';
import {loft,ribbon} from './airmesh.js';
export function buildPlane(){
const g=new THREE.Group();
const cream=new THREE.MeshPhysicalMaterial({color:0xf5efe6,roughness:.38,metalness:.01,clearcoat:.9,clearcoatRoughness:.12,side:THREE.DoubleSide});
const ruby=new THREE.MeshPhysicalMaterial({color:0x9b1d2e,roughness:.34,metalness:.02,clearcoat:.75,clearcoatRoughness:.18,side:THREE.DoubleSide});
const glass=new THREE.MeshPhysicalMaterial({color:0x1a2a4b,roughness:.08,metalness:.04,transparent:false,opacity:1,transmission:0,ior:1.5,clearcoat:1,clearcoatRoughness:.05,side:THREE.DoubleSide});
const metal=new THREE.MeshStandardMaterial({color:0x2a2a2e,roughness:.45,metalness:.7});
const chrome=new THREE.MeshPhysicalMaterial({color:0xd4d4d8,roughness:.15,metalness:.9,clearcoat:.6,clearcoatRoughness:.08});
const navRed=new THREE.MeshStandardMaterial({color:0xff2020,emissive:0xff2020,emissiveIntensity:.7});
const navGreen=new THREE.MeshStandardMaterial({color:0x20ff20,emissive:0x20ff20,emissiveIntensity:.7});
const ventMat=new THREE.MeshStandardMaterial({color:0x1a1a1e,roughness:.6,metalness:.3});
const frameMat=new THREE.MeshStandardMaterial({color:0x4a4a52,roughness:.35,metalness:.5});
const bladeMat=new THREE.MeshPhysicalMaterial({color:0x3a3a3e,roughness:.28,metalness:.6,clearcoat:.4,side:THREE.DoubleSide});
const fus=[[-4.5,0,0,.06,.04],[-3.8,0,0,.18,.12],[-2.8,0,0,.38,.28],[-1.8,0,0,.58,.42],[-0.8,0,0,.72,.52],[0,0,0,.82,.6],[0.8,0,0,.88,.65],[1.8,0,0,.9,.68],[2.8,0,0,.85,.62],[3.4,0,0,.7,.5],[3.9,0,0,.42,.3]];
g.add(loft('z',fus,16,cream));

const canopy=[[-1.9,0,.39,.07,.07],[-1.25,0,.55,.24,.21],[-.65,0,.66,.40,.34],[.02,0,.70,.46,.39],[.7,0,.68,.39,.31],[1.20,0,.58,.24,.16],[1.45,0,.57,.10,.08]];
g.add(loft('z',canopy,18,glass));
const ice=new THREE.MeshPhysicalMaterial({color:0x9eb7d5,roughness:.2,metalness:.18,clearcoat:1,side:THREE.DoubleSide});
g.add(ribbon([[[-.122,.873,-.95],[-.151,.857,-.97]],[[-.204,1.005,-.51],[-.249,.979,-.56]],[[-.235,1.034,.02],[-.279,1.006,-.03]],[[-.209,.945,.59],[-.24,.922,.55]],[[-.115,.783,.98],[-.159,.75,1.02]]],ice));
for(const side of [-1,1]){
  const rows=[[.62,.39,-.06,1.31,.15],[1.6,.24,-.015,1.24,.15],[3.3,.02,.08,.98,.12],[4.9,-.22,.21,.76,.10],[5.65,-.42,.28,.62,.086]];
  const ends=[[5.65,-.42,.28,.62,.086],[6.15,-.59,.34,.50,.064],[6.59,-.76,.39,.37,.056],[6.70,-.82,.40,.24,.035]];
  const scale=list=>list.map(([x,...vals])=>[side*x,...vals]);
  g.add(loft('x',scale(rows),16,cream),loft('x',scale(ends),16,ruby));
  const tail=[[.12,-3.50,.09,.63,.079],[1.1,-3.57,.14,.53,.065],[2.12,-3.77,.21,.38,.053],[2.41,-3.91,.24,.23,.033]];
  g.add(loft('x',scale(tail),12,cream));
  const line=[[1.35,-.91,.12],[2.95,-.91,.17],[4.75,-.91,.29],[5.65,-.98,.34]]
    .map(([x,z,y])=>[[side*x,y,z],[side*x,y,z-.048]]);
  g.add(ribbon(line,frameMat));
  const stripe=[[-4.0,.13,.025,.02],[-2.8,.35,.08,.055],[-1.8,.55,.13,.095],[-.8,.68,.16,.135],[0,.77,.17,.137],[.8,.81,.19,.132],[1.8,.84,.21,.125],[2.8,.81,.18,.091],[3.4,.69,.15,.058],[3.8,.48,.12,.038]]
    .map(([z,x,y,w])=>[[side*x,y-w,z],[side*x*.97,y+w,z]]);
  g.add(ribbon(stripe,ruby));
}
const fin=[[.12,0,-3.67,.17,.66],[.63,0,-3.72,.13,.56],[1.23,0,-3.94,.09,.39],[1.66,0,-4.12,.071,.26],[1.86,0,-4.18,.047,.18]];
g.add(loft('y',fin,14,ruby));
const tipL=new THREE.Mesh(new THREE.SphereGeometry(.081,10,7),navRed);
tipL.position.set(-6.64,.42,-.75);
g.add(tipL);
const tipR=new THREE.Mesh(new THREE.SphereGeometry(.081,10,7),navGreen);
tipR.position.set(6.64,.42,-.75);
g.add(tipR);
const vent1=new THREE.Mesh(new THREE.BoxGeometry(.10,.055,.23),ventMat);
vent1.position.set(.51,.43,3.37);
g.add(vent1);
const vent2=new THREE.Mesh(new THREE.BoxGeometry(.08,.03,.12));
vent2.position.set(-.51,.43,3.37);
g.add(vent2);
const vent3=new THREE.Mesh(new THREE.BoxGeometry(.11,.04,.22),ventMat);
vent3.position.set(0,.61,2.52);
g.add(vent3);
const spinner=[[3.86,0,0,.39,.29],[4.06,0,0,.34,.28],[4.29,0,0,.25,.23],[4.47,0,0,.13,.13],[4.56,0,0,.022,.022]];
g.add(loft('z',spinner,18,chrome));
const prop=new THREE.Group();
prop.position.set(0,0,4.2);
const blade=[[.3,0,0,.15,.03],[.8,0,0,.2,.04],[1.2,0,0,.18,.035],[1.6,0,0,.1,.02],[1.9,0,0,.04,.01]];
const b1=loft('y',blade,8,bladeMat);
const b2=loft('y',blade,8,bladeMat);
b2.rotation.z=Math.PI;
prop.add(b1);
prop.add(b2);
g.add(prop);
g.userData.propeller=prop;
return g;
}
