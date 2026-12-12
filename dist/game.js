import * as THREE from './three.module.min.js';
import { CanvasFlightRenderer } from './fallback.js';
import { routes, center, buildTerrain } from './terrain.js';
import { buildPlane } from './aircraft.js';
import { loft } from './airmesh.js';
import { setupMouseControl } from './mouse.js';

const container = document.getElementById('game-container');
const hud = document.getElementById('hud');
const levelDisplay = document.getElementById('level-display');
const gatesDisplay = document.getElementById('gates-display');
const healthDisplay = document.getElementById('health-display');
const killsDisplay = document.getElementById('kills-display');
const menuOverlay = document.getElementById('menu-overlay');
const startBtn = document.getElementById('start-btn');
const stateOverlay = document.getElementById('state-overlay');
const stateMessage = document.getElementById('state-message');
const retryBtn = document.getElementById('retry-btn');
const nextBtn = document.getElementById('next-btn');
const menuBtn = document.getElementById('menu-btn');

let mode = 'menu', level = 1;
// Distinct gate-ring colors per level (5 routes)
const levelRingColors = [
  { color: 0xffe188, emissive: 0xffb545 }, // Level 1 – Začiatok (bright gold)
  { color: 0x7ec8e3, emissive: 0x4fa8c8 }, // Level 2 – Rieka (teal/cyan)
  { color: 0xff9d76, emissive: 0xff6e42 }, // Level 3 – Skalný Pass (coral/orange)
  { color: 0x9be78b, emissive: 0x6fc862 }, // Level 4 – Hluboký Kaňon (green)
  { color: 0xd6b4ff, emissive: 0x9a7cff }  // Level 5 – Finále (violet/lavender)
];
// Enemy shooting enabled from level 3 onward
let enemyCanShoot = false;
let plane, scene, camera, renderer, clock, terrain; let vx=0, vy=0;
// Real recorded jet engine sample (casper.tw "Jet Engine Idle Whine", natural MP3) via Web Audio buffer for smooth looping.
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
let engineBuffer = null, engineSource = null, engineGain = null;
// Fetch the engine sample and decode it into a buffer once.
fetch('./engine-idle.mp3').then(r => r.arrayBuffer()).then(b => audioContext.decodeAudioData(b)).then(buf => { engineBuffer = buf; }).catch(() => {});
// Browsers block autoplay until a user gesture; start the engine loop on first interaction.
function startEngineLoop() {
  if (engineSource) return;
  if (!engineBuffer) return;
  engineGain = audioContext.createGain(); engineGain.gain.value = 0.55;
  engineGain.connect(audioContext.destination);
  engineSource = audioContext.createBufferSource();
  engineSource.buffer = engineBuffer; engineSource.loop = true; engineSource.playbackRate.value = 1.0;
  engineSource.connect(engineGain); engineSource.start();
}
// Enhanced smooth playback rate transitions with adaptive interpolation
let lastPlaybackRate = 1.0;
let playbackRateHistory = []; // Track recent rate changes for smoothing

function smoothPlaybackRate(target, dt) {
  // Adaptive interpolation: blend current rate with target using exponential smoothing
  const current = engineSource ? engineSource.playbackRate.value : lastPlaybackRate;
  
  // Use a weighted average that accounts for recent history to prevent abrupt jumps
  const historyWeight = Math.min(playbackRateHistory.length / 10, 0.8);
  const smoothedTarget = THREE.MathUtils.lerp(current, target, Math.min(dt * 2.5, 1));
  
  // Apply additional smoothing based on recent rate changes
  if (playbackRateHistory.length > 0) {
    const recentAvg = playbackRateHistory.reduce((a, b) => a + b) / playbackRateHistory.length;
    const blendedRate = THREE.MathUtils.lerp(smoothedTarget, recentAvg, historyWeight * 0.3);
    lastPlaybackRate = blendedRate;
  } else {
    lastPlaybackRate = smoothedTarget;
  }
  
  // Update playback rate with smooth transition
  if (engineSource) engineSource.playbackRate.value = lastPlaybackRate;
  
  // Maintain history buffer for future smoothing decisions
  playbackRateHistory.push(lastPlaybackRate);
  if (playbackRateHistory.length > 10) playbackRateHistory.shift();
}
startBtn.addEventListener('pointerdown', startEngineLoop);
retryBtn.addEventListener('pointerdown', startEngineLoop);
document.addEventListener('keydown', startEngineLoop);
// Success/failure cues: short synthesized chimes via Web Audio oscillators.
function playSuccess() {
  const o = audioContext.createOscillator(), g = audioContext.createGain();
  o.type = 'sine'; o.frequency.value = 520; g.gain.value = 0.3;
  o.connect(g); g.connect(audioContext.destination);
  o.frequency.setValueAtTime(520, audioContext.currentTime);
  o.frequency.linearRampToValueAtTime(780, audioContext.currentTime + 0.18);
  g.gain.setValueAtTime(0.3, audioContext.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.3);
  o.start(); o.stop(audioContext.currentTime + 0.32);
}
function playFail() {
  const o = audioContext.createOscillator(), g = audioContext.createGain();
  o.type = 'sawtooth'; o.frequency.value = 220; g.gain.value = 0.28;
  o.connect(g); g.connect(audioContext.destination);
  o.frequency.setValueAtTime(220, audioContext.currentTime);
  o.frequency.linearRampToValueAtTime(110, audioContext.currentTime + 0.22);
  g.gain.setValueAtTime(0.28, audioContext.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.35);
  o.start(); o.stop(audioContext.currentTime + 0.38);
}
// Improved shootdown sound: explosive burst with layered harmonics and reverb-like decay
function playShootdown() {
  const o1 = audioContext.createOscillator(), g1 = audioContext.createGain();
  const o2 = audioContext.createOscillator(), g2 = audioContext.createGain();
  
  // Primary oscillator: explosive square wave with rapid pitch drop
  o1.type = 'square'; o1.frequency.value = 480; g1.gain.value = 0.4;
  o1.connect(g1); g1.connect(audioContext.destination);
  o1.frequency.setValueAtTime(480, audioContext.currentTime);
  o1.frequency.exponentialRampToValueAtTime(60, audioContext.currentTime + 0.35);
  g1.gain.setValueAtTime(0.4, audioContext.currentTime);
  g1.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.4);
  
  // Secondary oscillator: metallic resonance layer for explosion texture
  o2.type = 'sawtooth'; o2.frequency.value = 320; g2.gain.value = 0.25;
  o2.connect(g2); g2.connect(audioContext.destination);
  o2.frequency.setValueAtTime(320, audioContext.currentTime);
  o2.frequency.exponentialRampToValueAtTime(140, audioContext.currentTime + 0.38);
  g2.gain.setValueAtTime(0.25, audioContext.currentTime);
  g2.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.42);
  
  o1.start(); o1.stop(audioContext.currentTime + 0.45);
  o2.start(); o2.stop(audioContext.currentTime + 0.48);
}
let keys = {}, gates = [], checkpoints = [], health = 3, immunity = 0;
let enemies = [], bullets = [], kills = 0; // Enemy planes and bullets for shooting
let progress = 0, finishZ = 1040, lastTime = 0, paused = false; // Longer route for landscape photo effect
let i = 0; // Route index variable (declared properly)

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
['W','A','D','S','Space','F'].forEach(k => {
  const b = document.createElement('button');
  b.dataset.key = k;
  b.textContent = ({W:'▲',A:'◀',D:'▶',S:'▼',Space:'⚡',F:'✸'})[k]; b.setAttribute('aria-label',({W:'Hore',A:'Vľavo',D:'Vpravo',S:'Dole',Space:'Zrýchliť',F:'Streliť'})[k]);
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
const mouse=setupMouseControl(renderer.domElement,{isFlying:()=>mode==='play'&&!paused,onFire:()=>fireBullet()});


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

// Enhanced enemy aircraft with more detailed military geometry and realistic materials
function buildEnemy(){
  const g=new THREE.Group();
  
  // Military camouflage palette with weathered textures
  const oliveDrab=new THREE.MeshPhysicalMaterial({color:0x3d4f26,roughness:.52,metalness:.18,clearcoat:.7,clearcoatRoughness:.18,side:THREE.DoubleSide});
  const steelGray=new THREE.MeshStandardMaterial({color:0x28382c,roughness:.58,metalness:.65});
  const camoPattern=new THREE.MeshPhysicalMaterial({color:0x2e4218,roughness:.42,metalness:.12,clearcoat:.6,side:THREE.DoubleSide});
  const cockpitGlass=new THREE.MeshPhysicalMaterial({color:0x162a38,roughness:.08,metalness:.06,transparent:false,opacity:1,ior:1.5,clearcoat:1,clearcoatRoughness:.04,side:THREE.DoubleSide});
  const engineMetal=new THREE.MeshStandardMaterial({color:0x26362a,roughness:.48,metalness:.72});
  
  // Fuselage - elongated military profile with tapered sections
  const fus=[[-5.2,0,0,.04,.02],[-4.6,0,0,.12,.08],[-3.8,0,0,.28,.18],[-2.9,0,0,.48,.32],[-2.0,0,0,.65,.45],[-1.1,0,0,.78,.55],[-.2,0,0,.82,.60],[.6,0,0,.80,.58],[1.5,0,0,.76,.54],[2.3,0,0,.68,.46],[3.1,0,0,.52,.36],[3.8,0,0,.34,.24],[4.2,0,0,.18,.14]];
  g.add(loft('z',fus,20,oliveDrab));
  
  // Cockpit canopy - reinforced glass with multiple layers
  const canopy=[[-2.6,0,.38,.05,.05],[-1.9,0,.54,.18,.16],[-1.2,0,.66,.32,.28],[-.4,0,.70,.42,.34],[.3,0,.68,.36,.28],[1.0,0,.58,.24,.16],[1.4,0,.56,.10,.08]];
  g.add(loft('z',canopy,22,cockpitGlass));
  
  // Wings - asymmetric camo pattern with reinforced edges
  for(const side of [-1,1]){
    const mainWings=[[.62,.38,-.06,1.35,.14],[1.72,.24,-.02,1.28,.14],[3.5,.02,.08,.98,.11],[5.2,-.22,.20,.76,.09],[6.0,-.40,.28,.64,.08]];
    const wingTips=[[6.0,-.40,.28,.64,.08],[6.6,-.58,.34,.52,.06],[7.1,-.76,.40,.38,.05],[7.4,-.82,.42,.24,.04]];
    const scale=list=>list.map(([x,...vals])=>[side*x,...vals]);
    g.add(loft('x',scale(mainWings),18,camoPattern));
    g.add(loft('x',scale(wingTips),18,steelGray));
    
    // Additional wing reinforcement panels
    const panel=[[.8,.42,-.04,.85,.09],[1.6,.30,-.01,.72,.08],[2.8,.06,.05,.60,.07]];
    g.add(loft('x',scale(panel),14,engineMetal));
    
    // Tail fin structure (multiple layers for detail)
    const tail=[[.12,-3.60,.09,.68,.08],[1.15,-3.88,.14,.58,.07],[2.28,-4.08,.22,.42,.05],[2.68,-4.28,.26,.26,.04]];
    g.add(loft('x',scale(tail),16,oliveDrab));
    
    // Vertical stabilizer (dark steel with reinforcement)
    const fin=[[.12,0,-3.90,.16,.68],[.72,0,-4.15,.12,.58],[1.38,0,-4.38,.09,.42],[1.92,0,-4.62,.07,.28],[2.22,0,-4.72,.05,.18]];
    g.add(loft('y',fin,16,steelGray));
  }
  
  // Navigation lights - military red/green with stronger emissive glow
  const tipL=new THREE.Mesh(new THREE.SphereGeometry(.085,12,9),new THREE.MeshStandardMaterial({color:0xff3838,emissive:0xff3838,emissiveIntensity:.75}));
  tipL.position.set(-7.4,.42,-.78);
  g.add(tipL);
  
  const tipR=new THREE.Mesh(new THREE.SphereGeometry(.085,12,9),new THREE.MeshStandardMaterial({color:0x38ff38,emissive:0x38ff38,emissiveIntensity:.75}));
  tipR.position.set(7.4,.42,-.78);
  g.add(tipR);
  
  // Engine spinner - chrome with high reflectivity
  const spinner=[[4.10,0,0,.42,.30],[4.35,0,0,.36,.29],[4.60,0,0,.26,.24],[4.88,0,0,.14,.14],[5.02,0,0,.03,.03]];
  const spinnerMat = new THREE.MeshPhysicalMaterial({color:0x9e9ea6,roughness:.16,metalness:.90,clearcoat:.6});
  g.add(loft('z',spinner,20,spinnerMat));
  
  // Propeller assembly - detailed blades with multiple segments
  const prop=new THREE.Group();
  prop.position.set(0,0,5.2);
  
  const blade=[[.32,0,0,.16,.03],[.85,0,0,.22,.04],[1.35,0,0,.20,.03],[1.85,0,0,.12,.02],[2.25,0,0,.04,.02]];
  const b1=loft('y',blade,10,new THREE.MeshPhysicalMaterial({color:0x363646,roughness:.28,metalness:.60,clearcoat:.35}));
  const b2=loft('y',blade,10,new THREE.MeshPhysicalMaterial({color:0x363646,roughness:.28,metalness:.60,clearcoat:.35}));
  
  b2.rotation.z=Math.PI;
  prop.add(b1);
  prop.add(b2);
  
  // Additional blade reinforcement layer
  const reinforce=[[.38,.02,.02,.14,.02],[.92,.06,.06,.18,.03],[1.48,.10,.10,.16,.03]];
  const r1=loft('y',reinforce,8,new THREE.MeshStandardMaterial({color:0x2e2e3a,roughness:.35,metalness:.55}));
  const r2=loft('y',reinforce,8,new THREE.MeshStandardMaterial({color:0x2e2e3a,roughness:.35,metalness:.55}));
  r2.rotation.z=Math.PI;
  prop.add(r1);
  prop.add(r2);
  
  g.add(prop);
  g.userData.propeller=prop;
  
  return g;
}

function setupLevel() {
  i = level - 1; // Use the actual route index for each level
  const r = routes[i];
  
  // Enhanced per-level visual differentiation with unique environmental elements
  scene.background = new THREE.Color(r.sky); 
  scene.fog.color.set(r.sky); 
  vx=0; vy=0; 
  
  health = 3; immunity = 0; paused = false; keys = {}; progress = 0;
  gates = []; checkpoints = [];

  // Level-specific gate layout variations (different spacing, altitude patterns)
  const gateSpacing = [92, 88, 96, 104, 112][i]; // Varying spacing per level
  const gateAltitudeBase = [48, 52, 56, 60, 64][i]; // Different altitude ranges
  
  for (let n = 0; n < 12; n++) {
    const z = 110 + n * gateSpacing;
    const x = center(z, i) + Math.sin(n * 1.6) * 8 + Math.cos(n * 0.9) * (i * 3); // More varied horizontal positions
    const y = gateAltitudeBase + Math.sin(n * 1.4) * 9 + Math.cos(n * 1.2) * (i * 2); // Different vertical patterns
    
    const rc = levelRingColors[(level - 1) % 5];
    
    // Level-specific ring geometry variations (different torus parameters)
    const ringRadius = [19, 22, 25, 28, 31][i]; // Varying ring sizes per level
    const tubeWidth = [0.8, 1.0, 1.2, 1.4, 1.6][i]; // Thicker rings for later levels
    
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, tubeWidth, 16 + i * 4, 32 + i * 8), // More segments for complex rings
      new THREE.MeshStandardMaterial({ 
        color: rc.color, 
        emissive: rc.emissive, 
        emissiveIntensity: .9 + i * 0.15 // Brighter emissive for later levels
      })
    );
    
    ring.position.set(x, y, z);
    scene.add(ring);
    
    checkpoints.push({ x, y, z, checked: false, evaluated:false });
    gates.push({ ring, x, y, z });
  }

  // Calculate finishZ first, then place enemies relative to it
  finishZ = gates[gates.length - 1].z + 85;
  
  // Enemy planes with level-specific count and positioning (after finishZ is set)
  const enemyCount = [3, 4, 5, 6, 7][i]; // More enemies in later levels
  const enemySpacing = [170, 160, 150, 140, 130][i]; // Tighter spacing for aggressive levels
  
  for (let n = 0; n < enemyCount; n++) {
    const z = finishZ - 230 - n * enemySpacing;
    const x = center(z, i) + Math.sin(n * 2.1) * 7 + Math.cos(n * 1.8) * (i * 4); // More varied positions
    const y = 55 + Math.sin(n * 1.7) * 8 + Math.cos(n * 1.5) * (i * 3); // Different altitude patterns
    
    const enemy = buildEnemy();
    enemy.position.set(x, y, z);
    scene.add(enemy);
    
    // Level-specific enemy behavior flags
    enemies.push({ 
      mesh: enemy, 
      x, y, z, 
      alive: true, 
      canShoot: level >= 3,
      shootFrequency: [0.5, 0.6, 0.7, 0.8, 0.9][i] // Higher shooting frequency for later levels
    });
  }
  
  // Enhanced terrain generation with level-specific parameters
  terrain = buildTerrain(scene, i, finishZ);
  
  plane = buildPlane();
  setupAircraftMaterials(plane);
  plane.position.set(checkpoints[0].x, checkpoints[0].y, 0);
  scene.add(plane); 
  follow(); 
  updateHUD();
}
function follow(){ camera.position.set(plane.position.x-4,plane.position.y+11,plane.position.z-23); camera.lookAt(center(plane.position.z+32,i)+2,plane.position.y+4,plane.position.z+35); }

function resetScene() {
  const materials=new Set(); const geometries=new Set();
  for(const item of [plane,terrain,...gates.map(g=>g.ring),...enemies.map(e=>e.mesh),...bullets.map(b=>b.mesh)]) if(item){scene.remove(item); item.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});}
  geometries.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose()); plane=null; terrain=null; gates=[]; enemies=[]; bullets=[]; kills=0;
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
  nextBtn.style.display = success && level < 5 ? 'inline' : 'none'; // Show next button if level < 5
}

function updateHUD() {
  levelDisplay.textContent = String(level); // Show actual level number
  const target = Math.ceil(checkpoints.length * 0.6);
  const passed = checkpoints.filter(c => c.checked).length;
  gatesDisplay.textContent = `${passed}/${target}`;
  healthDisplay.textContent = '● '.repeat(health)+'○ '.repeat(3-health);
  killsDisplay.textContent = String(kills);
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
      if (dist < 19) { cp.checked = true; gates[n].ring.visible=false; playSuccess(); } else { gates[n].ring.material.color.setHex(0x837d79); gates[n].ring.material.emissiveIntensity=.12; playFail(); } // Brighter failed gate color for landscape photo effect
    }
  }
}

function fireBullet(){
  if (mode !== 'play' || paused) return;
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 14),
    new THREE.MeshStandardMaterial({ color: 0xffd44a, emissive: 0xffa020, emissiveIntensity: .9 })
  );
  m.position.set(plane.position.x, plane.position.y, plane.position.z + 6);
  scene.add(m);
  bullets.push({ mesh: m, owner: 'player' });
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

  // Real engine sound: pitch/tempo and volume shift with altitude, direction and boost (Web Audio BufferSource)
  const currentAltitude = plane.position.y / 105; // Normalize altitude to 0-1 range
  const directionSpeed = Math.abs(vx) + Math.abs(vy); // Combined horizontal/vertical speed
  const boost = !!keys['Space']; // Boost only via Space key (left mouse now fires)

  // Smooth playback rate shifts engine pitch/tempo: higher altitude, faster direction, boost rev the engine up
  const targetRate = Math.max(0.7, Math.min(1.5, 1.0 + currentAltitude * 0.25 + directionSpeed * 0.03 + (boost ? 0.25 : 0)));
  smoothPlaybackRate(targetRate, dt);

  // Enhanced gain handling with smooth transitions and realistic engine roar
  if (engineGain) {
    // Calculate target gain based on altitude, direction speed, and boost state
    const targetGain = Math.min(0.85, 0.62 + currentAltitude * 0.14 + directionSpeed * 0.02 + (boost ? 0.12 : 0));
    
    // Smooth gain transition using exponential interpolation
    const currentGain = engineGain.gain.value;
    const smoothedGain = THREE.MathUtils.lerp(currentGain, targetGain, Math.min(dt * 3, 1));
    
    // Apply smooth gain with additional boost-specific modulation
    if (boost) {
      // Boost adds a temporary peak that decays over time
      const boostPeak = 0.18;
      const boostDecay = Math.max(0, boostPeak - dt * 0.5);
      engineGain.gain.value = Math.min(0.85, smoothedGain + boostDecay);
    } else {
      engineGain.gain.value = smoothedGain;
    }
  }

  const r = routes[i];
  const cx = center(plane.position.z, i);
  if (Math.abs(plane.position.x - cx) > r.half - 4 || plane.position.y < 8) {
    handleCollision();
  }

  if(keys['Space']) plane.position.z += baseSpeed * 0.5 * dt;
  immunity = Math.max(0, immunity - dt);
  progress = plane.position.z;
  checkGates();

  // Enemy planes fly toward player (opposite direction from player's forward motion)
  for (const e of enemies) {
    if (!e.alive) continue;
    e.mesh.position.z -= 80 * dt; // Enemies move backward (toward player)
    
    // Enemy shooting: from level 3 onward, enemies fire bullets toward player
    if (e.canShoot && !paused && mode === 'play') {
      const dx = plane.position.x - e.x, dy = plane.position.y - e.y, dz = plane.position.z - e.z;
      const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
      if (dist < 200) { // Close enough to fire
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.5, 8, 10),
          new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff2020, emissiveIntensity: .7 })
        );
        m.position.set(e.x, e.y, e.z - 6); // Fire backward toward player
        scene.add(m);
        bullets.push({ mesh: m, owner: 'enemy' });
      }
    }
    
    // Player bullets hit enemies
    for (const b of bullets) {
      if (b.owner !== 'player') continue;
      const dx = b.mesh.position.x - e.x, dy = b.mesh.position.y - e.y, dz = b.mesh.position.z - e.z;
      const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
      if (dist < 7) { e.alive = false; scene.remove(e.mesh); playShootdown(); kills++; updateHUD(); }
    }
  }
  // Remove player bullets that flew too far ahead, enemy bullets that passed player
  bullets = bullets.filter(b => {
    if (b.owner === 'player' && b.mesh.position.z > plane.position.z + 360) { scene.remove(b.mesh); return false; }
    if (b.owner === 'enemy' && b.mesh.position.z < plane.position.z - 120) { scene.remove(b.mesh); return false; }
    // Enemy bullets can hit player
    if (b.owner === 'enemy') {
      const dx = b.mesh.position.x - plane.position.x, dy = b.mesh.position.y - plane.position.y, dz = b.mesh.position.z - plane.position.z;
      const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
      if (dist < 5) { handleCollision(); scene.remove(b.mesh); return false; }
    }
    return true;
  });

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
  if(plane?.userData.propeller&&!paused&&mode!=="success"&&mode!=="fail") plane.userData.propeller.rotation.z+=dt*((keys.Space)?29:19);
  for(const e of enemies) if(e.alive && e.mesh?.userData.propeller) e.mesh.userData.propeller.rotation.z+=dt*17;
  renderer.render(scene, camera);
}

function togglePause(){if(mode!=='play')return; paused=!paused; keys={}; pauseBtn.textContent=paused?'POKRAČOVAŤ':'PAUZA'; document.body.dataset.mode=paused?'paused':'play'; mouse.reset(); if(audioContext){paused?audioContext.suspend():audioContext.resume();} if(engineGain) engineGain.gain.value=paused?0:0.55;}
const selectors=[...document.querySelectorAll('.level-buttons button[data-level]')];
function selectLevel(n){level=n; for(const b of selectors){const j=Number(b.dataset.level); b.setAttribute('aria-pressed',j===n); b.innerHTML='<b>0'+j+'</b><span>'+routes[j-1].name+'</span>'; }
  document.getElementById('route-target').textContent='Cieľ: aspoň '+Math.ceil(12*.6)+' z 12 brán.'; // Fixed target for single route
}
startBtn.addEventListener('click', startGame);
retryBtn.addEventListener('click', startGame);
nextBtn.addEventListener('click', () => {if(mode==='success'){level++; startGame();}}); // Advance to next level on success
menuBtn.addEventListener('click',showMenu);
selectors.forEach(btn=>btn.addEventListener('click',()=>selectLevel(Number(btn.dataset.level))));
const map={KeyW:'W',KeyA:'A',KeyS:'S',KeyD:'D',Space:'Space',KeyF:'F'};
document.addEventListener('keydown',e=>{const k=map[e.code]||e.code;if(mode==='play'&&(map[e.code]||k.startsWith('Arrow')||k==='Escape'||k==='KeyP'||k==='KeyF')) e.preventDefault(); if(!e.repeat&&(k==='KeyP'||k==='Escape'))togglePause(); else if(!e.repeat&&k==='KeyF')fireBullet(); else keys[k]=true;});
document.addEventListener('keyup',e=>{delete keys[map[e.code]||e.code];});
window.addEventListener('blur',()=>{keys={};});
tc.querySelectorAll('button[data-key]').forEach(btn=>{
  btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId); if(btn.dataset.key==='F') fireBullet(); else keys[btn.dataset.key]=true;});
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
      health, finish: finishZ, kills
    };
  }
};
