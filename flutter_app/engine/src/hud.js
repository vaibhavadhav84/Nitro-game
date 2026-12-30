import { clamp } from './course.js';
import { targets } from './sim.js';
export const $ = (id) => document.getElementById(id);
export const trackNames = ['NEON QUAY', 'REDLINE PASS', 'SOLSTICE BAY'];
const keys = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyA: 'left',
  KeyD: 'right',
  ArrowDown: 'brake',
  Space: 'brake',
  ArrowUp: 'gas',
  KeyW: 'gas',
  KeyN: 'nitro',
  ShiftLeft: 'nitro',
};
const held = new Map();
let wheel = 0,
  tilt = 0,
  zero = 0,
  boost = false,
  announceTime = 0,
  steering = 0;
function press(pointer, button) {
  if (button === 'nitro') boost = true;
  held.set(pointer, button);
  $(button).classList.add('pressed');
}
function release(pointer) {
  const b = held.get(pointer);
  held.delete(pointer);
  if (b && ![...held.values()].includes(b)) $(b).classList.remove('pressed');
  if (b === 'wheel') wheel = 0;
}
export function clearInput() {
  for (const p of held.keys()) release(p);
  boost = false;
}
export function tiltReading(value) {
  tilt = value;
}
export function input(cfg) {
  const pressed = (b) => $(b).classList.contains('pressed');
  const raw = cfg.control === 2 ? wheel : cfg.control === 1 ? (tilt - zero) * 2.25 : 0;
  const k = Number(pressed('right')) - Number(pressed('left'));
  steering = clamp((k || raw) * cfg.sensitivity, -1, 1);
  const result = {
    steer: steering,
    brake: pressed('brake'),
    gas: cfg.autoGas || pressed('gas'),
    nitro: boost,
  };
  boost = false;
  return result;
}
export function setupControls(pause, resume, quit, again, camera) {
  const buttons = { stop: pause, resume, quit, again, cam: camera, tilt: () => (zero = tilt) };
  for (const [id, fn] of Object.entries(buttons)) $(id).onclick = fn;
  for (const id of ['left', 'right', 'brake', 'gas', 'nitro', 'wheel']) {
    const b = $(id);
    function move(e) {
      if (id === 'wheel' && held.has(e.pointerId)) {
        const box = b.getBoundingClientRect();
        wheel = clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1);
      }
    }
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      press(e.pointerId, id);
      move(e);
    };
    b.onpointermove = move;
    b.onlostpointercapture = b.onpointerup = b.onpointercancel = (e) => release(e.pointerId);
  }
  window.onkeydown = (e) => {
    if (e.repeat || $('hud').hidden) return;
    if (keys[e.code]) press(e.code, keys[e.code]);
    if (e.code === 'Escape' || e.code === 'KeyP') $('pause').hidden ? pause() : resume();
    if (e.code === 'KeyC') camera();
  };
  window.onkeyup = (e) => release(e.code);
  window.onblur = clearInput;
}
const map = $('map').getContext('2d');
let trace, toMap;
export function prepareHud(r) {
  const cfg = r.cfg;
  clearInput();
  announceTime = 0;
  zero = tilt;
  $('hud').hidden = false;
  $('pause').hidden = true;
  $('left').hidden = $('right').hidden = cfg.control !== 0;
  $('wheel').hidden = cfg.control !== 2;
  $('tilt').hidden = cfg.control !== 1;
  $('gas').hidden = cfg.autoGas;
  $('controls').style.flexDirection = cfg.mirror ? 'row-reverse' : 'row';
  const maxInset = Math.max(0, (innerWidth * 0.91 - Math.min(innerWidth, innerHeight) * 1.12) / 2);
  $('controls').style.padding = '0 ' + Math.min(maxInset, cfg.dx * innerWidth) + 'px ' + cfg.dy * 100 + 'vh';
  $('mode').textContent = ['POS', 'TARGET', 'KO', 'FREE'][cfg.mode];
  const points = Array.from({ length: 300 }, (_, i) => r.course.at((i * r.course.length) / 300));
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs);
  const scale = 213 / Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0);
  toMap = (p) => [231 - (p.x - x0) * scale, 231 - (p.z - z0) * scale];
  trace = new Path2D();
  points.forEach((p) => trace.lineTo(...toMap(p)));
  trace.closePath();
}
export function announce(msg, duration = 1.1, big = false) {
  const b = $('message');
  b.textContent = msg.toUpperCase();
  b.style.fontSize = (big ? 16 : 6) + 'vmin';
  announceTime = duration;
}
export function hud(r, dt) {
  const p = r.player;
  const t = Math.floor(r.time * 100),
    timed = r.cfg.mode === 1;
  $('rank').textContent = [r.rank + '/6', targets[r.cfg.track] + 's', p.knockdowns, '∞'][r.cfg.mode];
  $('clock').textContent =
    Math.floor(t / 6000) +
    ':' +
    String(Math.floor(t / 100) % 60).padStart(2, '0') +
    '.' +
    String(t % 100).padStart(2, '0');
  $('clock').style.color = timed && r.time > targets[r.cfg.track] ? '#ff830c' : 'white';
  $('cp').textContent = 'GATE ' + p.cp + '/' + r.course.checkpoints.length;
  $('kph').textContent = Math.round(p.v * 3.6);
  $('fuel').style.width = (100 * p.charge) / p.spec.capacity + '%';
  $('fuel').style.background = p.perfect ? 'linear-gradient(90deg,#ff649c,#ffe963)' : '';
  $('prompt').textContent = p.perfect
    ? 'PERFECT'
    : p.boostTime >= 0.45 && p.boostTime <= 0.95
      ? 'TAP NITRO AGAIN'
      : p.drifting
        ? 'DRIFT  ' + (p.drift | 0) + ' M'
        : p.air > 0
          ? 'AIR  ' + p.air.toFixed(1) + ' S'
          : '';
  $('streaks').style.opacity = p.boost * 0.65;
  $('message').style.opacity = announceTime > 0 ? 1 : 0;
  announceTime -= dt;
  if (r.cfg.control === 2) $('wheel').style.transform = 'rotate(' + steering * 95 + 'deg)';
  map.clearRect(0, 0, 250, 250);
  map.lineJoin = 'round';
  map.lineWidth = 16;
  map.strokeStyle = '#14112a99';
  map.stroke(trace);
  map.lineWidth = 7;
  map.strokeStyle = '#fff9';
  map.stroke(trace);
  for (let i = r.drivers.length - 1; i >= 0; i--) {
    const c = r.drivers[i],
      pt = toMap(r.course.at(c.s, c.lane));
    map.beginPath();
    map.arc(...pt, i ? 6 : 10, 0, 7);
    map.fillStyle = i ? '#ff715f' : '#edff51';
    map.fill();
    map.strokeStyle = '#191526';
    map.lineWidth = 2;
    map.stroke();
  }
}
