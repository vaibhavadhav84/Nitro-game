import * as T from 'three';
import { buildWorld, buildStudio } from './world.js';
import { createCar } from './car.js';
import { grid, tick, step, damp } from './sim.js';
import { clamp } from './course.js';
import { Motor } from './audio.js';
import { effects } from './effects.js';
import {
  $,
  input,
  tiltReading,
  clearInput,
  setupControls,
  prepareHud,
  hud,
  announce,
  trackNames,
} from './hud.js';
import specs from './tuning.json' with { type: 'json' };

const embedded = !!window.Apex;
const post = (event) => window.Apex?.postMessage(JSON.stringify(event));
const renderer = new T.WebGLRenderer({
  canvas: $('view'),
  antialias: !/iPhone|iPad/.test(navigator.userAgent),
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.shadowMap.type = T.PCFShadowMap;
const camera = new T.PerspectiveCamera(60, 1, 0.08, 1450);
const sound = new Motor();
const colors = ['#ff5041', '#37dcff', '#fff162', '#ce50ff', '#bdff43', '#f5f1fa'];
let cfg = {
  car: 0,
  track: 0,
  paint: colors[0],
  mode: 0,
  upgrade: 0,
  difficulty: 1,
  control: 0,
  autoGas: true,
  sensitivity: 1,
  volume: 0.7,
  low: false,
  mirror: false,
  dx: 0,
  dy: 0,
};
let scene,
  world,
  vehicles,
  r,
  particles,
  countdown,
  acc,
  paused,
  doneWait,
  cam,
  clock = 0,
  last = 0,
  orbit = 0,
  autoOrbit = true,
  garage = false,
  anchor = 0.5,
  shake = 0;
let studioPending = false;
let previousBest = [],
  recording = [],
  ghost;
function resize() {
  const w = Math.max(1, innerWidth),
    h = Math.max(1, innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, Math.sqrt((cfg.low ? 580000 : 1460000) / Math.max(1, w * h))),
  );
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);
function clear() {
  sound.mute();
  world?.dispose?.();
  const resources = new Set();
  if (scene) {
    scene.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.isInstancedMesh) resources.add(o);
      if (o.shadow) resources.add(o.shadow);
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
        resources.add(m);
        for (const val of Object.values(m)) if (val?.isTexture) resources.add(val);
        if (m.uniforms)
          for (const uniform of Object.values(m.uniforms))
            if (uniform.value?.isTexture) resources.add(uniform.value);
      }
    });
    resources.add(scene.environment);
    resources.add(scene.background);
    for (const resource of resources) resource?.dispose?.();
  }
  scene = new T.Scene();
  renderer.shadowMap.enabled = !cfg.low;
  resize();
  r = null;
  world = null;
  vehicles = [];
  particles = null;
  ghost = null;
  paused = false;
  shake = 0;
  $('menu').hidden = $('hud').hidden = $('pause').hidden = true;
  camera.clearViewOffset();
}
function showroom(data) {
  const reuse = !r && vehicles?.length && cfg.car === data.car && cfg.low === data.low;
  cfg = { ...cfg, ...data };
  if (garage && !data.garage) {
    orbit = -0.84;
    autoOrbit = true;
  }
  garage = !!data.garage;
  if (!reuse) {
    clear();
    world = buildStudio(scene, cfg.low);
    const car = createCar(cfg.car, cfg.paint, cfg.low);
    scene.add(car.root);
    vehicles = [car];
    orbit = -0.84;
    autoOrbit = true;
  } else vehicles[0].setPaint(cfg.paint);
  anchor = data.anchor ?? 0.65;
  if (!embedded) {
    $('menu').hidden = false;
    $('summary').innerText = specs[cfg.car].name.toUpperCase() + '  /  ' + trackNames[cfg.track];
  }
}
function race(data) {
  cfg = { ...cfg, ...data };
  studioPending = false;
  clear();
  r = grid(cfg);
  world = buildWorld(scene, r.course, cfg.low);
  vehicles = r.drivers.map((c) => {
    const car = createCar(c.car, c.id ? colors[c.id] : cfg.paint, cfg.low || !!c.id);
    scene.add(car.root);
    return car;
  });
  particles = effects(scene, r, cfg.low);
  countdown = 3.45;
  acc = doneWait = cam = 0;
  recording = [];
  previousBest = [];
  if (cfg.mode === 1) {
    try {
      previousBest = JSON.parse(localStorage.getItem('tide-ghost-' + cfg.track) || '[]');
    } catch {
      previousBest = [];
    }
    if (previousBest.length) {
      ghost = createCar(cfg.car, '#11effc', true).root;
      const ghostMaterial = new T.MeshBasicMaterial({
        color: 0x67eaff,
        transparent: true,
        opacity: 0.21,
        depthWrite: false,
      });
      ghost.traverse((o) => {
        if (o.isMesh) {
          o.material = ghostMaterial;
          o.castShadow = false;
        }
      });
      scene.add(ghost);
    }
  }
  prepareHud(r);
  sound.start(cfg.volume);
  renderRace(0);
  renderer.render(scene, camera);
  last = performance.now();
  post({ type: 'started' });
}
function updateCar(c, i, dt) {
  const model = vehicles[i],
    path = r.course,
    p = path.at(c.s, c.lane);
  const back = path.at(c.s - 1.7),
    front = path.at(c.s + 1.7);
  const pitch = c.air
    ? Math.atan2(c.vy, Math.max(28, c.v)) * 0.7
    : c.ramp
      ? Math.atan2(c.ramp.height, c.ramp.length)
      : Math.atan2(front.y - back.y, 3.4);
  const compress = Math.sin(c.land * 18) * c.land * 0.19;
  const body = model.root;
  body.visible = !c.out && (!i || (!c.finish && Math.abs(c.s - r.player.s) < 390));
  if (!body.visible) return;
  body.position.set(p.x, p.y + c.y + 0.018 + compress + 0.7 * (1 - Math.cos(c.roll)), p.z);
  body.rotation.set(-pitch + (c.brake ? 0.018 : 0), p.yaw - c.slip - c.spin, c.roll - 0.04 * c.steer, 'YXZ');
  model.shadow.visible = c.y < 0.35 || !!c.ramp;
  model.update(dt, c.v, c.steer, c.brake, c.boost, clock);
}
const target = new T.Vector3(),
  desired = new T.Vector3();
function renderRace(dt) {
  const c = r.player,
    t = r.course;
  r.drivers.forEach((d, i) => updateCar(d, i, dt));
  if (ghost) {
    const f = r.time * 10,
      j = Math.floor(f),
      a = previousBest[j],
      b = previousBest[j + 1];
    ghost.visible = !!b;
    if (b) {
      const mix = (i) => a[i] + (b[i] - a[i]) * (f - j),
        p = t.at(mix(0), mix(1));
      ghost.position.set(p.x, p.y + mix(2), p.z);
      ghost.rotation.set(0, p.yaw - mix(3), mix(4));
    }
  }
  const intro = clamp((countdown - 0.35) / 3, 0, 1),
    hood = cam === 2 && intro === 0;
  const distance = hood ? -0.78 : (cam === 1 ? 5.5 : 7.25) + c.boost * 0.72;
  const pos = t.at(c.s, c.lane),
    lane = c.lane - c.slip * 2;
  const a = t.at(c.s - distance, clamp(lane, -t.widthAt(c.s - distance) + 1, t.widthAt(c.s - distance) - 1));
  const aim = t.at(c.s + (hood ? 18 : 11) + c.v * 0.065, c.lane + c.steer * 1.15);
  const angle = pos.yaw + intro * 2.38;
  desired.set(a.x, (hood ? 1.34 : cam === 1 ? 2.32 : 3.12) + a.y + c.y * (hood ? 1 : 0.76), a.z);
  if (intro > 0)
    desired.set(
      pos.x - distance * Math.sin(angle),
      pos.y + 2.6 + Math.sin(intro * Math.PI) * 1.4,
      pos.z - distance * Math.cos(angle),
    );
  if (!dt || hood || intro > 0) camera.position.copy(desired);
  else {
    const fraction = 1 - Math.exp(-dt * 16);
    camera.position.x = desired.x;
    camera.position.z = desired.z;
    camera.position.y += (desired.y - camera.position.y) * fraction;
  }
  target.set(aim.x, aim.y + 1.03 + c.y * 0.58, aim.z);
  if (intro) target.lerp(new T.Vector3(pos.x, pos.y + 0.76, pos.z), Math.min(1, intro * 3));
  shake = Math.max(0, shake - dt);
  camera.position.y += (Math.random() - 0.5) * shake * 1.55;
  camera.lookAt(target);
  camera.rotateZ(c.steer * (c.drifting ? 0.046 : 0.012) + (Math.random() - 0.5) * shake * 0.11);
  camera.fov = damp(camera.fov, 55 + (12 * c.v) / c.top + 8 * c.boost - 10 * intro, 6, dt || 1);
  camera.updateProjectionMatrix();
  vehicles[0].root.visible = !hood;
  let side = 0;
  for (const e of r.events) {
    if (['Barrier', 'Impact', 'Land', 'Knockdown'].includes(e.name)) {
      shake = e.name === 'Land' ? 0.16 : 0.29;
      side = e.value || 1;
      sound.cue(e.name);
      if (e.name !== 'Knockdown') continue;
    }
    if (e.name !== 'Checkpoint') sound.cue(e.name);
    announce(e.name === 'Checkpoint' ? 'Gate ' + e.value + ' / 7' : e.name, 0.9);
  }
  r.events.length = 0;
  particles(dt, clock, side);
  world.update(clock, c.s);
  hud(r, dt);
  sound.update(c);
}
function finish() {
  const c = r.player;
  if (cfg.mode === 1 && (!previousBest.length || recording.length < previousBest.length)) {
    try {
      localStorage.setItem('tide-ghost-' + cfg.track, JSON.stringify(recording));
    } catch {
      /* Storage may be unavailable in private sessions. */
    }
  }
  const result = {
    type: 'finish',
    time: r.time,
    position: r.rank,
    knockdowns: c.knockdowns,
    tricks: c.tricks,
    drift: c.drift,
  };
  showroom({ ...cfg, anchor: 0.64 });
  post(result);
  if (!embedded) $('summary').innerText = 'P' + result.position + '   /   ' + result.time.toFixed(2) + ' S';
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!world || paused || document.hidden || !innerWidth || !innerHeight) return;
  if (now - last < 1000 / (cfg.low || !r ? 30 : 60) - 1.6) return;
  const dt = clamp((now - last) * 0.001, 0.001, 0.12);
  last = now;
  clock += dt;
  if (!r) {
    if (autoOrbit) orbit += dt * (garage ? 0.22 : Math.cos(clock * 0.45) * 0.052);
    const d = Math.max(6.95, 14.1 / camera.aspect) * (garage ? 1.08 : 1);
    camera.position.set(d * Math.sin(orbit), 1.53 + Math.sin(clock * 0.7) * 0.12, d * Math.cos(orbit));
    camera.lookAt(0, 0.73, 0);
    camera.fov = 33;
    camera.setViewOffset(innerWidth, innerHeight, (0.5 - anchor) * innerWidth, 0, innerWidth, innerHeight);
    vehicles[0].update(dt, 0, 0, false, 0, clock);
    world.update(clock, 0);
  } else {
    if (countdown > 0) {
      const before = Math.ceil(countdown);
      countdown -= dt;
      if (before !== Math.ceil(countdown)) {
        announce(countdown > 0 ? String(Math.ceil(countdown)) : 'GO', 0.82, true);
        sound.cue(countdown > 0 ? 'count' : 'go');
      }
    } else if (!r.done) {
      acc += dt;
      while (acc >= step && !r.done) {
        tick(r, input(cfg));
        acc -= step;
        if (cfg.mode === 1 && recording.length <= r.time * 10) {
          const c = r.player;
          recording.push([c.s, c.lane, c.y, c.slip, c.roll].map((v) => Math.round(v * 100) / 100));
        }
      }
      if (r.done) {
        sound.cue('finish');
        announce('Finish', 1.4, true);
      }
    } else if ((doneWait += dt) > 1.4) {
      finish();
      return;
    }
    renderRace(dt);
  }
  renderer.render(scene, camera);
  if (studioPending && !r) {
    studioPending = false;
    post({ type: 'studioReady' });
  }
}
function pause() {
  if (r && !r.done) {
    paused = true;
    clearInput();
    sound.mute();
    $('pause').hidden = false;
  }
}
function resume() {
  if (!r) return;
  paused = false;
  last = performance.now();
  sound.start(cfg.volume);
  $('pause').hidden = true;
}
function quit() {
  showroom(cfg);
  post({ type: 'quit' });
}
function cameraChange() {
  cam = (cam + 1) % 3;
  announce(['Chase', 'Close', 'Hood'][cam]);
}
setupControls(pause, resume, quit, () => race(cfg), cameraChange);
window.addEventListener('pointerdown', () => {
  if (r && !paused) sound.start(cfg.volume);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
$('next').onclick = () => showroom({ ...cfg, car: (cfg.car + 1) % 3 });
$('route').onclick = () => showroom({ ...cfg, track: (cfg.track + 1) % 3 });
$('start').onclick = () => race(cfg);
window.receive = (data) => {
  switch (data.type) {
    case 'studio':
      showroom(data);
      studioPending = true;
      break;
    case 'rotate':
      orbit += data.angle;
      autoOrbit = false;
      break;
    case 'touch':
      if (r) {
        r.cfg.control = 0;
        cfg.control = 0;
        prepareHud(r);
      }
      break;
    case 'tilt':
      tiltReading(data.value);
      break;
    case 'pause':
      pause();
      break;
    case 'resume':
      resume();
      break;
    case 'race':
      race(data);
      break;
    case 'quality':
      renderer.shadowMap.enabled = !data.low;
      cfg.low = data.low;
      resize();
      break;
  }
};
$('view').addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  pause();
  post({ type: 'error', message: 'Graphics context lost. Reload the game.' });
});
if (embedded) post({ type: 'ready' });
else showroom(cfg);
requestAnimationFrame(frame);
