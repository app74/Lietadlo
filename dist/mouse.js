export function setupMouseControl(canvas, options) {
  const btn = document.createElement('button');
  btn.id = 'mouse-mode';
  btn.textContent = 'MYŠ VYP';
  btn.setAttribute('aria-pressed', 'false');
  document.body.appendChild(btn);

  const reticle = document.createElement('div');
  reticle.id = 'mouse-reticle';
  reticle.setAttribute('aria-hidden', 'true');
  document.body.appendChild(reticle);

  const center = document.createElement('div');
  center.id = 'mouse-center';
  center.setAttribute('aria-hidden', 'true');
  document.body.appendChild(center);

  let enabled = false;
  let lastX = 0, lastY = 0, hasMoved=false;

  btn.addEventListener('click', () => {
    enabled = !enabled;
    btn.setAttribute('aria-pressed', String(enabled));
    btn.textContent=enabled?'MYŠ ZAP':'MYŠ VYP';
    hasMoved=false;
    if (!enabled) {
      lastX = 0; lastY = 0;
      releaseBoost();
    }
    sync();
  });

  function releaseBoost() {
    options.onBoost(false);
  }

  function ramp(v) {
    const dz = 0.08, full = 0.35;
    if (Math.abs(v) < dz) return 0;
    const t = Math.min((Math.abs(v) - dz) / (full - dz), 1);
    return Math.sign(v) * t;
  }

  function compute(cx, cy) {
    const rect = canvas.getBoundingClientRect();
    const midX = rect.width / 2, midY = rect.height / 2;
    const sx = (cx - midX) / midX;
    const sy = (midY - cy) / midY;
    return { x: ramp(sx), y: ramp(sy) };
  }

  function sync() {
    const flying = options.isFlying();
    reticle.style.display = enabled && flying && hasMoved ? '' : 'none';
    center.style.display = enabled && flying ? '' : 'none';
    if (!enabled || !flying) releaseBoost();
  }

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!enabled || !options.isFlying()) return;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const r = compute(cx, cy);
    lastX = r.x;
    lastY = r.y;
    hasMoved=true;
    reticle.style.left=e.clientX+'px'; reticle.style.top=e.clientY+'px';
    sync();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (!enabled || !options.isFlying()) return;
    options.onBoost(true);
  });

  window.addEventListener('pointerup', (e) => {if(e.pointerType==='mouse' && e.button===0) releaseBoost();});
  canvas.addEventListener('pointercancel', reset);

  window.addEventListener('blur', () => {
    reset();
  });

  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    reset();
  });

  function sample() {
    if (!enabled || !options.isFlying()) return { x: 0, y: 0 };
    return { x: lastX, y: lastY };
  }

  function active() {
    return enabled && options.isFlying();
  }

  function reset() {
    lastX = 0; lastY = 0; hasMoved=false;
    options.onBoost(false);
    sync();
  }

  sync();
  return { sample, active, reset, sync };
}
