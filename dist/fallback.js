import * as T from './three.module.min.js';
export class CanvasFlightRenderer {
 constructor(){
  this.domElement=document.createElement('canvas');
  this.ctx=this.domElement.getContext('2d',{alpha:false});
  this.pixel=1;
 }
 setPixelRatio(){this.pixel=1;}
 setSize(w,h){ this.w=w;this.h=h;this.domElement.width=w;this.domElement.height=h; }
 setAnimationLoop(fn){const go=()=>{fn();requestAnimationFrame(go);};requestAnimationFrame(go);}
 render(scene,camera){
  const c=this.ctx,W=this.w,H=this.h;if(!W||!H||!c)return;
  camera.updateMatrixWorld();scene.updateMatrixWorld();
  const sky=scene.background??new T.Color(0xe4aa78), clear=new T.Color();
  const rgb=(co)=>{co.getRGB(clear,T.SRGBColorSpace);return 'rgb('+Math.round(Math.min(1,clear.r)*255)+','+Math.round(Math.min(1,clear.g)*255)+','+Math.round(Math.min(1,clear.b)*255)+')';};
  const bg=c.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,rgb(sky.clone().lerp(new T.Color(0x304462),.62)));
  bg.addColorStop(.58,rgb(sky.clone().lerp(new T.Color(0xffdead),.26)));
  bg.addColorStop(1,rgb(sky.clone().multiplyScalar(.7)));c.fillStyle=bg;c.fillRect(0,0,W,H);
  const polys=[],rings=[],sun=[],view=new T.Matrix4(),v=new T.Vector3(),nv=new T.Vector3(),worldN=new T.Matrix3(),paint=new T.Color();
  const sight=new T.Vector3(),half=new T.Vector3(),lamp=new T.Vector3(-.44,.78,.45).normalize();
  const F=H*.5/Math.tan(camera.fov*Math.PI/360),near=1.1;
  const toScreen=p=>[W*.5+p[0]*F/-p[2],H*.5-p[1]*F/-p[2]];
  const position=(x,y,z,m)=>{v.set(x,y,z).applyMatrix4(m);return [v.x,v.y,v.z];};
  function clip(tri){const out=[];for(let i=0;i<tri.length;i++){
    const a=tri[i],b=tri[(i+1)%tri.length],inside=a[2]<-near,next=b[2]<-near;
    if(inside)out.push(a);if(inside!==next){const f=(-near-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,-near]);}
  }return out;}
  scene.traverseVisible(o=>{
    if(!o.isMesh||!o.geometry||!o.material)return;
    const g=o.geometry,m=o.material,pa=g.attributes.position,n=g.attributes.normal,co=g.attributes.color;
    view.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld);
    if(g.type==='TorusGeometry'&&g.parameters.radius>5){const p=position(0,0,0,view);if(p[2]<-near&&p[2]>-550)rings.push({p,r:g.parameters.radius,color:m.emissiveIntensity>.3?'#ffc36b':'#b89d8e'});return;}
    if(m.isMeshBasicMaterial&&g.type==='SphereGeometry'&&g.parameters.radius>10){
      const p=position(0,0,0,view);if(p[2]<-near)sun.push({p,r:g.parameters.radius});return;
    }
    const ctr=position(0,0,0,view);
    if(g.type!=='BufferGeometry'&&(ctr[2]>35||ctr[2]<-630))return;
    worldN.getNormalMatrix(o.matrixWorld);
    const idx=g.index, count=idx?idx.count:pa.count;
    for(let k=0;k<count;k+=3){
      const a=idx?idx.getX(k):k,b=idx?idx.getX(k+1):k+1,d=idx?idx.getX(k+2):k+2;
      if(d>=pa.count)break;
      const p=position(pa.getX(a),pa.getY(a),pa.getZ(a),view),q=position(pa.getX(b),pa.getY(b),pa.getZ(b),view),r=position(pa.getX(d),pa.getY(d),pa.getZ(d),view);
      const depth=-(p[2]+q[2]+r[2])/3;
      if(depth<-.6||depth>550||Math.min(p[2],q[2],r[2])>-near)continue;
      const points=clip([p,q,r]).map(toScreen);if(points.length<3)continue;
      if(points.every(t=>t[0]<0)||points.every(t=>t[0]>W)||points.every(t=>t[1]<0)||points.every(t=>t[1]>H))continue;
      if(co&&m.vertexColors)paint.setRGB(co.getX(a),co.getY(a),co.getZ(a));else paint.copy(m.color??new T.Color(0xffffff));
      if(n){
        nv.set(n.getX(a),n.getY(a),n.getZ(a)).applyMatrix3(worldN).normalize();
        if(o.userData.airframe){
          const wp=v.set(pa.getX(a),pa.getY(a),pa.getZ(a)).applyMatrix4(o.matrixWorld);
          sight.copy(camera.position).sub(wp).normalize();
          if(nv.dot(sight)<0)nv.negate();
          half.copy(sight).add(lamp).normalize();
          const lit=Math.max(0,nv.dot(lamp)),shine=Math.pow(Math.max(0,nv.dot(half)),7+28*(1-(m.roughness??.43)));
          const ambient=.34+.26*Math.max(0,nv.y);
          paint.multiplyScalar(ambient+.67*lit);
          const cool=Math.max(0,nv.y)*.045;
          paint.r+=shine*.42+cool*.24;paint.g+=shine*.34+cool*.62;paint.b+=shine*.29+cool;
          if(m.emissive){const e=m.emissiveIntensity??1;paint.r+=m.emissive.r*e;paint.g+=m.emissive.g*e;paint.b+=m.emissive.b*e;}
        }else paint.multiplyScalar(.90+Math.abs(nv.x*.56+nv.y*.79-nv.z*.24)*.53);
      }
      paint.lerp(sky,Math.min(.92,Math.max(0,(depth-95)/455)));
      polys.push({depth,points,color:rgb(paint)});
    }
  });
  for(const s of sun){const [x,y]=toScreen(s.p),r=s.r*F/-s.p[2];if(r>0&&r<250){
    const glow=c.createRadialGradient(x,y,0,x,y,r*3.2);glow.addColorStop(0,'#ffe2a8b8');glow.addColorStop(1,'#ffe2a800');
    c.fillStyle=glow;c.fillRect(x-r*3.2,y-r*3.2,r*6.4,r*6.4);c.fillStyle='#ffecd1';c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  }}
  for(const ring of rings)polys.push({depth:-ring.p[2],ring});
  polys.sort((a,b)=>b.depth-a.depth);
  for(const o of polys){
    c.beginPath();if(o.ring){const {p,r,color}=o.ring,[x,y]=toScreen(p),rad=r*F/-p[2];if(rad<380){c.strokeStyle=color;c.lineWidth=Math.max(1.3,rad*.063);c.shadowBlur=Math.min(19,rad*.22);c.shadowColor=color;c.ellipse(x,y,rad,rad*.98,0,0,2*Math.PI);c.stroke();c.shadowBlur=0;}continue;}
    const points=o.points;c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();c.fillStyle=o.color;c.fill();c.strokeStyle=o.color;c.lineWidth=.55;c.stroke();
  }
 }
}
