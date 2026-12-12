import * as THREE from './three.module.min.js';
import { CanvasFlightRenderer } from './fallback.js';
import { routes, center, buildTerrain } from './terrain.js';
import { buildPlane } from './aircraft.js';
import { setupMouseControl } from './mouse.js';

const container = document.getElementById('game-container');
const hud = document.getElementById('hud');
const levelDisplay = document.getElementById('level-display');
const gatesDisplay = document.getElementById('gates-display');
const healthDisplay = document.getElementById('health-display');
const menuOverlay = document.getElementById('menu-overlay');
const startBtn = document.getElementById('start-btn');
const stateOverlay = document.getElementById('state-overlay');
const stateMessage = document.getElementById('state-message');
const retryBtn = document.getElementById('retry-btn');
const nextBtn = document.getElementById('next-btn');
const menuBtn = document.getElementById('menu-btn');

let mode = 'menu', level = 1, i = 0;
let plane, scene, camera, renderer, clock, terrain; let vx=0, vy=0;
// Audio engine for aircraft sound simulation
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
const engineOscillator = audioContext.createOscillator();
const engineGainNode = audioContext.createGain();
const altitudeOscillator = audioContext.createOscillator();
const altitudeGainNode = audioContext.createGain();
const windOscillator = audioContext.createOscillator(); // Direction-dependent airflow sound
const windGainNode = audioContext.createGain();

engineOscillator.type = 'sine';
engineOscillator.frequency.value = 120; // Base frequency for engine hum
engineGainNode.gain.value = 0.3; // Engine volume level
altitudeOscillator.type = 'sine';
altitudeOscillator.frequency.value = 440; // Altitude direction sound base frequency
altitudeGainNode.gain.value = 0.2; // Altitude sound volume
windOscillator.type = 'sawtooth'; // Richer airflow timbre
windOscillator.frequency.value = 90; // Base airflow frequency
windGainNode.gain.value = 0.12; // Airflow volume level

engineOscillator.connect(engineGainNode);
engineGainNode.connect(audioContext.destination);
altitudeOscillator.connect(altitudeGainNode);
altitudeGainNode.connect(audioContext.destination);
windOscillator.connect(windGainNode);
windGainNode.connect(audioContext.destination);

engineOscillator.start();
altitudeOscillator.start();
windOscillator.start();
// Browser suspends AudioContext until a user gesture; resume on first interaction.
function resumeAudio(){ if(audioContext.state==='suspended') audioContext.resume().catch(()=>{}); }
startBtn.addEventListener('pointerdown', resumeAudio);
retryBtn.addEventListener('pointerdown', resumeAudio);
document.addEventListener('keydown', resumeAudio);
let keys = {}, gates = [], checkpoints = [], health = 3, immunity = 0;
let progress = 0, finishZ = 1040, lastTime = 0, paused = false; // Longer route for landscape photo effect

const style = document.createElement('style');
style.textContent = `#progress-bar{width:100%;height:8px;background:#333}#progress-fill{height:100%;background:#4f8;width:0%}#touch-controls{display:flex;gap:6px;padding:4px}#touch-controls button{min-width:48px;height:48px;font-size:20px}`;
// HUD and touch styling supplied by style.css.

const pb = document.createElement('div');
pb.id = 'progress-bar';
const pf = document.createElement('div');
pf.id = 'progress-fill';
pb.appendChild(pf);
container.appendChild(pb);

const tc = document.createElement('div');
tc.id = 'touch-controls';
['W','A','D','S','Space'].forEach(k => {
  const b = document.createElement('button');
  b.dataset.key = k;
  b.textContent = ({W:'▲',A:'◀',D:'▶',S:'▼',Space:'⚡'})[k]; b.setAttribute('aria-label',({W:'Hore',A:'Vľavo',D:'Vpravo',S:'Dole',Space:'Zrýchliť'})[k]);
  tc.appendChild(b);
});
container.appendChild(tc);

const pc = document.createElement('div');
pc.id = 'pause-controls';
const pauseBtn = document.createElement('button');
pauseBtn.dataset.key = 'P'; pauseBtn.id='pause-btn';
pauseBtn.textContent = 'PAUZA';
pc.appendChild(pauseBtn);
container.appendChild(pc);

scene = new THREE.Scene();
camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1100);
try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { renderer = new CanvasFlightRenderer(); }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.65)); renderer.setSize(window.innerWidth, window.innerHeight); renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.52; // Higher exposure for brighter, more vivid colors
container.appendChild(renderer.domElement);
let mouseBoost=false;
const mouse=setupMouseControl(renderer.domElement,{isFlying:()=>mode==='play'&&!paused,onBoost:on=>{mouseBoost=on;}});


let aircraftEnvironment=null;

function setupAircraftMaterials(aircraft) {
  const materials=new Set();
  aircraft.traverse(o=>{if(o.isMesh){o.userData.airframe=true; materials.add(o.material);}});
  if(!renderer.isWebGLRenderer)return;
  if(!aircraftEnvironment){
    const W=192,H=96,data=new Float32Array(W*H*4);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const lat=(y+.5)/H*Math.PI,az=(x+.5)/W*Math.PI*2;
      const vx=Math.sin(lat)*Math.cos(az),vy=-Math.cos(lat),vz=Math.sin(lat)*Math.sin(az);
      const above=Math.max(vy,0), ground=Math.max(-vy,0);
      const sun=2.1*Math.pow(Math.max(0,vx*(-.49)+vy*.61+vz*.62),66);
      const horizon=Math.exp(-Math.abs(vy)*7.0);
      const k=(y*W+x)*4;
      data[k]=.22+.25*above+.17*ground+.34*horizon+sun;
      data[k+1]=.17+.38*above+.065*ground+.22*horizon+sun*.76;
      data[k+2]=.16+.63*above+.025*ground+.12*horizon+sun*.53;
      data[k+3]=1;
    }
    const source=new THREE.DataTexture(data,W,H,THREE.RGBAFormat,THREE.FloatType);
    source.mapping=THREE.EquirectangularReflectionMapping;
    source.needsUpdate=true;
    try{
      const generator=new THREE.PMREMGenerator(renderer);
      aircraftEnvironment=generator.fromEquirectangular(source);
      generator.dispose();
    }catch{aircraftEnvironment=null;}finally{source.dispose();}
  }
  if(aircraftEnvironment)for(const m of materials)if(m?.isMeshStandardMaterial){
    m.envMap=aircraftEnvironment.texture;m.envMapIntensity=.68;m.needsUpdate=true;
  }
}


scene.add(new THREE.AmbientLight(0x666677)); // Brighter ambient light for better visibility
const dl = new THREE.DirectionalLight(0xffffff, 2.4); // Stronger directional light
dl.position.set(5, 30, 10);
scene.add(dl);
scene.fog = new THREE.Fog(0xe8a97c,120,600); // Warmer sky color and reduced fog distance

clock = new THREE.Clock();

function setupLevel() {
  i = 0; // Single route for all levels
  const r = routes[i];
  scene.background = new THREE.Color(r.sky); scene.fog.color.set(r.sky); vx=0; vy=0; // Warmer sky background for landscape photo effect
  health = 3; immunity = 0; paused = false; keys = {}; progress = 0;
  gates = []; checkpoints = [];

  for (let n = 0; n < 12; n++) { // Fixed number of gates regardless of level
    const z = 110 + n * 92;
    const x = center(z, i) + Math.sin(n * 1.6) * 8;
    const y = 48 + Math.sin(n * 1.4) * 9; // Higher gate altitude for landscape photo effect
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(19, 0.8, 16, 32),
      new THREE.MeshStandardMaterial({ color: 0xffe188, emissive:0xffb545, emissiveIntensity:.9 }) // Brighter gate colors for landscape photo effect
    );
    ring.position.set(x, y, z);
    scene.add(ring);
    checkpoints.push({ x, y, z, checked: false, evaluated:false });
    gates.push({ ring, x, y, z });
  }

  finishZ = gates[gates.length - 1].z + 85;
  terrain = buildTerrain(scene, i, finishZ);
  plane = buildPlane();
  setupAircraftMaterials(plane);
  plane.position.set(checkpoints[0].x, checkpoints[0].y, 0);
  scene.add(plane); follow(); updateHUD();
}
function follow(){ camera.position.set(plane.position.x-4,plane.position.y+11,plane.position.z-23); camera.lookAt(center(plane.position.z+32,i)+2,plane.position.y+4,plane.position.z+35); }

function resetScene() {
  const materials=new Set(); const geometries=new Set();
  for(const item of [plane,terrain,...gates.map(g=>g.ring)]) if(item){scene.remove(item); item.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});}
  geometries.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose()); plane=null; terrain=null; gates=[];
}
function startGame() {
  resetScene(); setupLevel(); mode = 'play'; paused = false;
  menuOverlay.style.display = 'none';
  stateOverlay.style.display = 'none'; document.body.dataset.mode='play'; pauseBtn.textContent='PAUZA'; mouse.reset();
}

function showMenu() {
  resetScene(); setupLevel(); mode = 'menu'; document.body.dataset.mode='menu'; selectLevel(level); mouse.reset();
  menuOverlay.style.display = 'flex';
  stateOverlay.style.display = 'none';
}

function endGame(success) {
  mode = success ? 'success' : 'fail'; document.body.dataset.mode='result'; mouse.reset();
  stateOverlay.style.display = 'flex';
  stateMessage.textContent = success ? 'Trasa zvládnutá!' : (health<=0?'Náraz do kaňonu':'Nestačilo brán');
  nextBtn.style.display = success && level < 5 ? 'inline' : 'none'; // No more levels - single route
}

function updateHUD() {
  levelDisplay.textContent = '1'; // Single route, no levels
  const target = Math.ceil(checkpoints.length * 0.6);
  const passed = checkpoints.filter(c => c.checked).length;
  gatesDisplay.textContent = `${passed}/${target}`;
  healthDisplay.textContent = '● '.repeat(health)+'○ '.repeat(3-health);
  pf.style.width = `${Math.min(progress / finishZ, 1) * 100}%`;
}

function handleCollision() {
  const r = routes[i];
  if (immunity > 0) return;
  health--; immunity = 1.2;
  const cx = center(plane.position.z, i);
  plane.position.x = cx;
  plane.position.y = Math.max(48, plane.position.y); // Higher minimum altitude for landscape photo effect
  if (health <= 0) endGame(false);
}

function checkGates() {
  for (let n = 0; n < checkpoints.length; n++) {
    const cp = checkpoints[n];
    if (!cp.evaluated && plane.position.z >= cp.z) { cp.evaluated=true;
      const dx = plane.position.x - cp.x;
      const dy = plane.position.y - cp.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 19) { cp.checked = true; gates[n].ring.visible=false; } else { gates[n].ring.material.color.setHex(0x837d79); gates[n].ring.material.emissiveIntensity=.12; } // Brighter failed gate color for landscape photo effect
    }
  }
}

function update(dt) {
  if (paused || mode !== 'play' || !dt) return;
  const baseSpeed = 52 + i * 4; // Slightly faster for landscape photo effect
  plane.position.z += baseSpeed * dt;
  let dx = 0, dy = 0;
  if (keys['W'] || keys['ArrowUp']) dy += 28 * dt;
  if (keys['S'] || keys['ArrowDown']) dy -= 28 * dt;
  if (keys['A'] || keys['ArrowLeft']) dx += 28 * dt;
  if (keys['D'] || keys['ArrowRight']) dx -= 28 * dt;
  const aim=mouse.sample(); if(dx===0)dx=-aim.x*28*dt; if(dy===0)dy=aim.y*28*dt;
  vx=THREE.MathUtils.lerp(vx,dx/dt,Math.min(dt*9,1)); vy=THREE.MathUtils.lerp(vy,dy/dt,Math.min(dt*9,1));
  if(dt>0){ plane.position.x += vx*dt; plane.position.y += vy*dt; }
  plane.rotation.z=-vx*.015; plane.rotation.x=-vy*.009;
  plane.position.y = Math.min(plane.position.y, 105); // Higher ceiling for landscape photo effect

  // Audio simulation: altitude/direction sound changes based on movement
  const currentAltitude = plane.position.y / 105; // Normalize altitude to 0-1 range
  const directionSpeed = Math.abs(vx) + Math.abs(vy); // Combined horizontal/vertical speed
  
  // Engine frequency varies with speed boost
  engineOscillator.frequency.value = (keys['Space']||mouseBoost) ? 160 : 120;
  
  // Altitude sound frequency changes with altitude and direction
  altitudeOscillator.frequency.value = 440 + currentAltitude * 80 + directionSpeed * 3;
  
  // Gain modulation for more realistic sound simulation
  engineGainNode.gain.value = Math.min(0.5, 0.3 + (keys['Space']||mouseBoost)*0.2);
  altitudeGainNode.gain.value = Math.min(0.4, 0.2 + currentAltitude*0.15);

  const r = routes[i];
  const cx = center(plane.position.z, i);
  if (Math.abs(plane.position.x - cx) > r.half - 4 || plane.position.y < 8) {
    handleCollision();
  }

  if (keys['Space']||mouseBoost) plane.position.z += baseSpeed * 0.5 * dt;
  immunity = Math.max(0, immunity - dt);
  progress = plane.position.z;
  checkGates();

  const target = Math.ceil(checkpoints.length * 0.6);
  const passed = checkpoints.filter(c => c.checked).length;
  if (plane.position.z >= finishZ && passed >= target) endGame(true);
  else if (plane.position.z >= finishZ) endGame(false);

  follow();
  updateHUD();
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  if(plane?.userData.propeller&&!paused&&mode!=="success"&&mode!=="fail") plane.userData.propeller.rotation.z+=dt*((keys.Space||mouseBoost)?29:19);
  renderer.render(scene, camera);
}

function togglePause(){if(mode!=='play')return; paused=!paused; keys={}; pauseBtn.textContent=paused?'POKRAČOVAŤ':'PAUZA'; document.body.dataset.mode=paused?'paused':'play'; mouse.reset();}
const selectors=[...document.querySelectorAll('.level-buttons button[data-level]')];
function selectLevel(n){level=n; for(const b of selectors){const j=Number(b.dataset.level); b.setAttribute('aria-pressed',j===n); b.innerHTML='<b>0'+j+'</b><span>'+routes[j-1].name+'</span>'; }
  document.getElementById('route-target').textContent='Cieľ: aspoň '+Math.ceil(12*.6)+' z 12 brán.'; // Fixed target for single route
}
startBtn.addEventListener('click', startGame);
retryBtn.addEventListener('click', startGame);
nextBtn.addEventListener('click', () => {if(mode==='success'){startGame();}}); // Single route - restart same level
menuBtn.addEventListener('click',showMenu);
selectors.forEach(btn=>btn.addEventListener('click',()=>selectLevel(Number(btn.dataset.level))));
const map={KeyW:'W',KeyA:'A',KeyS:'S',KeyD:'D',Space:'Space'};
document.addEventListener('keydown',e=>{const k=map[e.code]||e.code;if(mode==='play'&&(map[e.code]||k.startsWith('Arrow')||k==='Escape'||k==='KeyP')) e.preventDefault(); if(!e.repeat&&(k==='KeyP'||k==='Escape'))togglePause(); else keys[k]=true;});
document.addEventListener('keyup',e=>{delete keys[map[e.code]||e.code];});
window.addEventListener('blur',()=>{keys={};});
tc.querySelectorAll('button[data-key]').forEach(btn=>{
  btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);keys[btn.dataset.key]=true;});
  for(const event of ['pointerup','pointercancel','lostpointercapture']) btn.addEventListener(event,()=>delete keys[btn.dataset.key]);
});
pauseBtn.addEventListener('click',togglePause);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

showMenu();
renderer.setAnimationLoop(animate);

window.canyonTest = {
  snapshot() {
    return {
      mode:paused?'paused':mode, level,
      player: { x: plane ? plane.position.x : 0, y: plane ? plane.position.y : 0, z: plane ? plane.position.z : 0 },
      gates: { passed: checkpoints.filter(c => c.checked).length, total: checkpoints.length, target: Math.ceil(checkpoints.length * 0.6) },
      checkpoints: checkpoints.map(c => ({ x: c.x, y: c.y, z: c.z, checked: c.checked })),
      health, finish: finishZ
    };
  }
};
