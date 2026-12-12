import * as THREE from './three.module.min.js';

import { rockSurface } from './rock-surface.js';
let rockTextures;
export const routes = [
  { name: "Začiatok", sky: 0xe8b98c, rock: 0xd15442, water: 0x4a8db8, speed: 1.0, half: 50, bend: 0 },
  { name: "Rieka", sky: 0xe8c97a, rock: 0xc4643f, water: 0x3f7fb5, speed: 1.2, half: 58, bend: 1 },
  { name: "Skalný Pass", sky: 0xe7a96d, rock: 0xb85a38, water: 0x3a6fb0, speed: 1.4, half: 66, bend: 2 },
  { name: "Hluboký Kaňon", sky: 0xe69b5c, rock: 0xa94f33, water: 0x3363a8, speed: 1.6, half: 74, bend: 3 },
  { name: "Finále", sky: 0xe58d4e, rock: 0x98422e, water: 0x2c58a0, speed: 1.8, half: 82, bend: 4 }
];

function seed(s){let q=s|0;return ()=>((q=(Math.imul(q,1664525)+1013904223)|0)>>>0)/4294967296;}
export function center(z,i){
  return (Math.sin(z*.014)+.42*Math.sin(z*.039))*(5+i*3.8); // More detailed center for landscape photo effect
}
export function buildTerrain(world,i,finish){
  const r=routes[i],g=new THREE.Group(),random=seed(18324+i*596),rock=new THREE.Color(r.rock); // Warmer seed for landscape photo effect
  const start=-126,end=finish+400,step=8,sections=Math.ceil((end-start)/step); // Longer route for landscape photo effect

  // Colorado Plateau sedimentary strata palette
  const strataColors=[ // Warmer, brighter strata colors for landscape photo effect
    new THREE.Color(0xd68a5c),new THREE.Color(0xe79b61),new THREE.Color(0xb87352), // Warmer, brighter strata colors for landscape photo effect
    new THREE.Color(0xd68a5c),new THREE.Color(0xe79b61),new THREE.Color(0xb87352), // Warmer, brighter strata colors for landscape photo effect
    new THREE.Color(0xf4ca80),new THREE.Color(0xe79d71),new THREE.Color(0xa8634e),
    new THREE.Color(0xd68c7c),new THREE.Color(0xf3b88e),new THREE.Color(0xb67059),
    new THREE.Color(0xe49068),new THREE.Color(0xc88168),new THREE.Color(0xffa37d) // Warmer, brighter strata colors for landscape photo effect
  ]; // Brighter, warmer sandstone palette for landscape photo effect
  const thinBands=[-2,2,6,9,13,16,21,26,32,36,43,47,51,59,64,66,74,82,85,91,99,106]; // More detailed thin bands for landscape photo effect

  function mesh(pos,col,type){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    geo.computeVertexNormals();
    if(type==='rock'){
      const uv=[];
      for(let j=0;j<pos.length;j+=3)uv.push(pos[j+2]/48+pos[j]/92,pos[j+1]/33+pos[j]/68);
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    }
    const surface=type==='rock'?(rockTextures??=rockSurface()):{}; // Warmer texture for landscape photo effect
    const material=new THREE.MeshStandardMaterial({...surface,vertexColors:true,side:THREE.DoubleSide,
      roughness:type==='water'?.36:.88}); // Warmer material for landscape photo effect
    const thing=new THREE.Mesh(geo,material);g.add(thing);return thing;
  }

  function tri(pos,col,a,b,c,paint){
    pos.push(a[0],a[1],a[2]);pos.push(b[0],b[1],b[2]);pos.push(c[0],c[1],c[2]);
    col.push(paint.r,paint.g,paint.b);col.push(paint.r,paint.g,paint.b);col.push(paint.r,paint.g,paint.b);
  }

  function quad(pos,col,a,b,c,d,paint){
    tri(pos,col,b,d,c,paint.clone().multiplyScalar(.96+random()*.08)); // Warmer quad color for landscape photo effect
  }

  // Canyon walls — layered sedimentary strata with erosion detail
  for(const side of [-1,1]){
    const pos=[],col=[];
    const strata=Array.from({length:sections+1},(_,n)=>{
      const z=start+n*step,mid=center(z,i);
      // Meandering bedding follows global coordinates
      const drift=4.2*Math.sin(z*.048+side)+3.2*Math.cos(z*.11); // More detailed erosion for landscape photo effect
      const meander=2.4*Math.sin(z*.089+side*.35)+1.6*Math.cos(z*.13); // More detailed erosion for landscape photo effect
      const hill=.86+.22*Math.sin(z*.014+side)+.15*Math.cos(z*.032+side*2)+.07*Math.sin(z*.12); // More detailed erosion for landscape photo effect

      // Build layered points following thin bedding bands
      const pts=thinBands.map((y,b)=>{
        // Rugged erosion: buttress variation per band
        const buttress=(b?4.8*Math.sin(z*.062+b*.63)+1.8*Math.sin(z*.19+b*.28)+random()*.7:0); // More detailed erosion for landscape photo effect
        // Sculpted rounded ledges at upper bands
        const ledge=b>=13?(b-12)*3.4:3.4*Math.sin(b*.96); // More detailed ledges for landscape photo effect
        // Weathering streak displacement (intermittent dark verticals)
        const eroded=2.2*Math.sin(z*.041+Math.sin(z*.091)*.85+side*.6+b*.17); // More detailed erosion for landscape photo effect
        const offset=r.half+2+drift+meander+buttress+ledge+eroded;
        const safeOffset=r.half-4+.28*Math.log1p(Math.exp((offset-(r.half-4))/.28)); // More detailed erosion for landscape photo effect
        return [mid+side*safeOffset,y*hill+(b?random()*.85:0),z]; // More detailed erosion for landscape photo effect
      });

      // Upper rim / plateau edge
      const top=pts[pts.length-1];
      pts.push([mid+side*(r.half+92+random()*16),top[1]+6+12*random(),z]); // More detailed rim for landscape photo effect
      return pts;
    });

    for(let n=0;n<sections;n++){
      for(let b=0;b<strata[0].length-1;b++){
        // Layered ochre/beige sandstone with segment variation
        const segment=.98+.16*Math.sin(n*.142+b*.57)+.06*Math.sin(n*.78-b*.85)+random()*.06; // More detailed erosion for landscape photo effect
        // Thin meandering bedding: distinct layer colors per band index
        const baseColor=strataColors[b%strataColors.length].clone();
        // Intermittent dark vertical weathering streaks (reduced for landscape photo effect)
        const stain=(.5+.5*Math.sin(n*.34+Math.sin(n*.149+side)*2.6+b*.118))**6; // Reduced exponent for less dark staining
        let paint=baseColor.lerp(rock,.36).multiplyScalar(segment*(1-.42*stain)); // Warmer base color blend for landscape photo effect
        // Sandy banks accent at upper bands (brighter for landscape photo effect)
        if(b>=thinBands.length-3){
          paint.lerp(new THREE.Color(0xf49376),.58); // Brighter sandy bank color for landscape photo effect
        }
        // Reduce strong color noise: blend toward adjacent layer subtly (reduced for landscape photo effect)
        if(b%5===0){
          paint.lerp(strataColors[(b+1)%strataColors.length],.22); // More subtle blending for landscape photo effect
        }

        const a=strata[n][b],c=strata[n][b+1],d=strata[n+1][b],e=strata[n+1][b+1];
        if(side<0)quad(pos,col,a,c,d,e,paint);
        else quad(pos,col,c,a,e,d,paint);
      }
    }
    mesh(pos,col,'rock');

    // Distant varied silhouettes — natural mesa/buttress formations (not symmetric cylinders)
    const mesaMat=new THREE.MeshStandardMaterial({color:rock.clone().multiplyScalar(.92),flatShading:true}); // Brighter mesa color for landscape photo effect
    for(let n=0;n<Math.ceil((end-start)/120);n++){ // Wider spacing for landscape photo effect
      const z=start+55+n*120; // Wider spacing for landscape photo effect
      const x=center(z,i)+side*(r.half+42+random()*76);
      const h=56+random()*120; // Taller mesas for landscape photo effect
      // Varied silhouette: irregular geometry via asymmetric radii and segments
      const topR=11+random()*16,botR=22+random()*15;
      const segs=13, geo=new THREE.CylinderGeometry(topR,botR,h,segs,7); // More detailed geometry for landscape photo effect
      const pa=geo.attributes.position, ph=random()*6.28;
      for(let k=0;k<pa.count;k++){
        const x=pa.getX(k),y=pa.getY(k),z=pa.getZ(k),angle=Math.atan2(z,x);
        const q=1+.28*Math.sin(3*angle+ph)+.18*Math.sin(5*angle-ph)+.16*Math.cos(y*.14+ph); // More detailed erosion for landscape photo effect
        pa.setXYZ(k,x*q*1.28+y*.16,y+Math.hypot(x,z)*(.15*Math.sin(angle+ph)),z*q*.92); // More detailed geometry for landscape photo effect
      }
      geo.computeVertexNormals();
      const mesa=new THREE.Mesh(geo,mesaMat);
      // Offset position slightly for natural asymmetry
      mesa.position.set(x+(random()-.5)*12,h*.62,z); // Larger offset for landscape photo effect
      g.add(mesa);
    }

    // Occasional rocks/gravel on sandy banks — small irregular shapes
    const rockMat=new THREE.MeshStandardMaterial({color:new THREE.Color(0xc88963),flatShading:true}); // Brighter rock color for landscape photo effect
    for(let n=0;n<12;n++){ // More rocks for landscape photo effect
      const z=start+30+n*160; // Wider spacing for landscape photo effect
      const x=center(z,i)+side*(32+random()*Math.max(5,r.half-40)); // Wider spacing for landscape photo effect
      const sz=.75+random()*2.4; // Larger rocks for landscape photo effect
      // Irregular rock: use SphereGeometry with few segments for rough look
      const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(sz,0),rockMat);
      rock.position.set(x,.1,z);rock.scale.set(1+.7*random(),.8,1);rock.rotation.y=random()*6.28; // Larger scale for landscape photo effect
      g.add(rock);
    }
  }

  // Water surface — teal water with subtle patches/fine ripples and natural shoreline
  const riverPos=[],riverCol=[],bankPos=[],bankCol=[],fleckPos=[],fleckCol=[];
  const track=(z,x,y)=>[center(z,i)+x,y,z];
  const width=z=>23+4.6*Math.sin(z*.031)+2.1*Math.sin(z*.089+.5)+.72*Math.sin(z*.29); // Wider water surface for landscape photo effect
  const ax=z=>3.6*Math.sin(z*.031+i*.9)+2.1*Math.cos(z*.058-i); // More detailed water surface for landscape photo effect
  const water=new THREE.Color(r.water).lerp(new THREE.Color(0x5a9f85),.86); // Brighter teal water for landscape photo effect
  const sand=new THREE.Color(0xd3946a).lerp(rock,.28), damp=new THREE.Color(0x977a5b); // Brighter sand and damp colors for landscape photo effect
  const div=10;
  for(let n=0;n<sections;n++){
    const a=start+n*step,b=a+step,wa=width(a),wb=width(b),xa=ax(a),xb=ax(b);
    for(let k=0;k<div;k++){
      const lo=k*2/div-1,hi=(k+1)*2/div-1,edge=Math.abs((lo+hi)*.5);
      const tone=water.clone().lerp(damp,Math.min(.72,edge**6*.85)) // Brighter water tone for landscape photo effect
        .multiplyScalar(1+.12*Math.sin(n*.64+k*2.3)+.065*Math.cos(n*1.8-k*.97)); // More detailed water surface for landscape photo effect
      quad(riverPos,riverCol,track(a,xa+wa*hi,.16),track(a,xa+wa*lo,.16),track(b,xb+wb*hi,.16),track(b,xb+wb*lo,.16),tone);
    }
    for (const side of [-1,1]){
      const nearA=xa+side*wa,nearB=xb+side*wb;
      for(let k=0;k<3;k++){
        const f=[0,.091,.35,1];
        const rise=[.22,.14,.06,-2.4]; // More detailed ledges for landscape photo effect
        const ledge=(z,x,j)=>track(z,x+(side*(r.half+16)-x)*f[j],rise[j]+(j===2?.12*Math.sin(z*.16):0));
        const tone=sand.clone().lerp(damp,k===0?.58:k===1?.26:0).multiplyScalar(1+.14*Math.sin(n*.91+k+side)); // Brighter sand tones for landscape photo effect
        const p=ledge(a,nearA,k),q=ledge(a,nearA,k+1),s=ledge(b,nearB,k),u=ledge(b,nearB,k+1);
        if(side<0)quad(bankPos,bankCol,p,q,s,u,tone);else quad(bankPos,bankCol,q,p,u,s,tone);
      }
    }
    for(let k=0;k<3;k++){
      const z=a+random()*step,w=width(z),x=ax(z)+(random()-.5)*w*1.7,span=.9+random()*4.2; // More detailed flecks for landscape photo effect
      tri(fleckPos,fleckCol,track(z,x+span,.175),track(z+.04,x-span,.175),track(z+.35,x+span*.57,.175),
        water.clone().lerp(new THREE.Color(0xd5e4ba),.22+random()*.28)); // Brighter water fleck color for landscape photo effect
    }
  }
  mesh(riverPos,riverCol,'water');mesh(fleckPos,fleckCol,'water');mesh(bankPos,bankCol,'sand');

  // Sun sphere — preserved from original
  const sun=new THREE.Mesh(new THREE.SphereGeometry(40,32,24),new THREE.MeshBasicMaterial({color:0xfffbba,fog:false})); // Larger, brighter sun for landscape photo effect
  sun.position.set(-95-i*13,104+i*3,Math.max(560,finish*.72));g.add(sun);

  // Lighting — preserved exactly (plane relies on these)
  const sunlight=new THREE.DirectionalLight(0xffee98,3.2);sunlight.position.set(-160,180,-40);g.add(sunlight); // Stronger warm directional light for landscape photo effect
  g.add(new THREE.HemisphereLight(0xffefdf,0x557b81,2.2)); // Brighter hemisphere light for landscape photo effect

  world.add(g);return g;
}
