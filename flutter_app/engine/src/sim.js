import { clamp, makeCourse } from './course.js';
import cars from './tuning.json' with { type: 'json' };
export const step = 1 / 120;
export const targets = [37, 41, 45];
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
const sign = (x) => (x >= 0 ? 1 : -1);
const racers = [0, 1, 2, 0, 2, 1];
export function grid(config = {}) {
  const cfg = { track: 0, car: 0, mode: 0, difficulty: 1, upgrade: 0, ...config };
  const course = makeCourse(cfg.track);
  const drivers = Array.from({ length: cfg.mode === 0 || cfg.mode === 2 ? 6 : 1 }, (_, i) => {
    const car = i ? racers[i] : cfg.car,
      spec = cars[car];
    const tune = i ? [0.77, 0.86, 0.96][cfg.difficulty] + 0.015 * i : 1 + 0.02 * cfg.upgrade;
    return {
      id: i,
      car,
      spec,
      top: (spec.kph * tune) / 3.6,
      accel: spec.accel * (i ? tune : 1 + 0.05 * cfg.upgrade),
      s: i ? 7 + Math.floor((i - 1) / 2) * 9 : 0,
      lane: i ? (i === 5 ? 0 : i % 2 ? 3.55 : -3.55) : 0,
      v: 0,
      vx: 0,
      steer: 0,
      slip: 0,
      drifting: false,
      brake: false,
      charge: spec.capacity * 0.58,
      boost: 0,
      boostTime: -1,
      perfect: false,
      cp: 0,
      y: 0,
      vy: 0,
      air: 0,
      spin: 0,
      roll: 0,
      trick: 0,
      land: 0,
      ramp: null,
      hit: 0,
      drift: 0,
      tricks: 0,
      knockdowns: 0,
      out: 0,
      finish: 0,
      pass: 0,
      aiNitro: 2 + i * 1.2,
      side: 0,
    };
  });
  return {
    cfg,
    course,
    drivers,
    player: drivers[0],
    time: 0,
    rank: drivers.length,
    pickups: course.pickups.map((p) => ({ ...p, active: true })),
    events: [],
    done: false,
  };
}
function emit(r, c, name, value = 0) {
  if (!c.id) r.events.push({ name, value });
}
function add(c, n) {
  c.charge = Math.min(c.spec.capacity, c.charge + n);
}
function ai(r, c, dt) {
  const { course: t, cfg } = r;
  const here = t.curvature(c.s + 10),
    turn = t.curvature(c.s + 30 + c.v * 0.75, 32);
  let lane = clamp(turn * 650, -5, 5) + (c.id - 3) * 1.2;
  let front = null;
  for (const other of r.drivers) {
    if (other === c || other.out || other.finish) continue;
    const gap = other.s - c.s;
    if (gap > 0 && gap < 34 && Math.abs(c.lane - other.lane) < 3.5 && (!front || front.s > other.s))
      front = other;
  }
  if (front && c.pass <= 0) {
    c.side = front.lane > 0 ? -1 : 1;
    c.pass = 1.3;
  }
  if (c.pass > 0) {
    lane = c.side * 6;
    c.pass -= dt;
  }
  if (t.island(c.s + 48) || t.island(c.s)) lane = sign(c.lane) * 12;
  const target = Math.min(c.top, Math.sqrt((29 + cfg.difficulty * 6) / Math.max(0.0001, Math.abs(turn))));
  c.aiNitro -= dt;
  const nitro = c.aiNitro <= 0 && Math.abs(turn) < 0.006 && c.charge > 15;
  if (nitro) c.aiNitro = 8 + c.id * 0.5;
  return {
    steer: clamp((lane - c.lane) * 0.15 - c.vx * 0.07 + here * c.v * 0.16, -1, 1),
    brake: c.v > target + 3,
    gas: c.v < target + 1,
    nitro,
  };
}
function drive(r, c, input, dt) {
  const { course: t } = r;
  c.hit = Math.max(0, c.hit - dt);
  c.land = Math.max(0, c.land - dt);
  const turn = t.curvature(c.s + 5);
  const { brake = false, gas = true, nitro = false, steer = 0 } = input;
  c.steer = damp(c.steer, clamp(steer, -1, 1), 9, dt);
  c.brake = brake;
  if (nitro && c.charge > 0) {
    if (c.boostTime < 0) {
      c.boostTime = 0;
      emit(r, c, 'Nitro');
    } else if (c.boostTime >= 0.45 && c.boostTime <= 0.95 && !c.perfect) {
      c.perfect = true;
      emit(r, c, 'Perfect nitro');
    }
  }
  if (c.boostTime >= 0) {
    c.charge = Math.max(0, c.charge - dt * (c.perfect ? 24 : 20));
    c.boostTime += dt;
    if (!c.charge || brake) {
      c.boostTime = -1;
      c.perfect = false;
    }
  }
  c.boost = damp(c.boost, c.boostTime < 0 ? 0 : c.perfect ? 1 : 0.64, 9, dt);
  const air = c.air > 0;
  c.drifting =
    !air &&
    c.v > 12 &&
    ((brake && Math.abs(c.steer) > 0.22) ||
      (c.drifting && Math.abs(c.slip) > 0.14 && Math.abs(c.steer) > 0.24 && c.steer * c.slip > 0));
  if (c.drifting) {
    c.drift += c.v * dt;
    add(c, dt * 13);
  }
  const grip = c.spec.handling / 84;
  const desired = c.steer * (c.drifting ? 0.56 : 0.085);
  c.slip = damp(c.slip, desired, c.drifting ? 4.5 : 7 * grip, dt);
  const top = c.top * (1 + 0.34 * c.boost);
  const push = gas ? c.accel * (1 - 0.68 * (c.v / top) ** 2) : -5;
  const a = brake ? (c.drifting ? -6 : -c.spec.brake) : push;
  c.v = clamp(
    c.v + dt * (air ? 0.3 : a + c.boost * 19 - (c.drifting ? 3 : 0)),
    0,
    Math.max(top, c.v - 18 * dt),
  );
  // Track frame lateral tyre acceleration, with an assisted racing line.
  const authority = (clamp(c.v * 0.84, 0, 17) * grip) / (1 + c.v * 0.003);
  const outward = clamp(turn * c.v * c.v * 0.097, -12, 12);
  const lateral = c.steer * authority * (c.drifting ? 1.22 : 1) - outward;
  c.vx = damp(c.vx, lateral, air ? 1.5 : c.drifting ? 3 : 6 * grip, dt);
  c.lane += dt * c.vx;
  const prev = c.s;
  c.s += (dt * c.v * (1 - Math.min(0.14, Math.abs(c.vx) * 0.006))) / clamp(1 - turn * c.lane, 0.83, 1.16);
  const edge = t.widthAt(c.s) - 1.18,
    split = t.island(c.s);
  if (Math.abs(c.lane) > edge || (split > 0 && Math.abs(c.lane) < split + 1.14)) {
    const outside = Math.abs(c.lane) > edge;
    const wall = sign(c.lane) * (outside ? 1 : -1);
    c.lane = sign(c.lane) * (outside ? edge : split + 1.14);
    if (c.hit <= 0 && c.v > 6) {
      c.v *= 0.84;
      c.hit = 0.48;
      emit(r, c, 'Barrier', wall);
    }
    c.vx = -wall * 4;
    c.slip *= 0.65;
  }
  if (!air) {
    for (const ramp of t.ramps) {
      if (prev < ramp.s && c.s >= ramp.s && Math.abs(c.lane - ramp.lane) < ramp.width * 0.5) c.ramp = ramp;
    }
    if (c.ramp) {
      const a = c.ramp,
        k = (c.s - a.s) / a.length;
      c.y = Math.min(1, k) * a.height;
      if (k >= 1) {
        c.ramp = null;
        c.air = 0.001;
        c.vy = clamp((c.v * a.height) / a.length, 4, 17);
        c.flight = (c.vy + Math.sqrt(c.vy ** 2 + 44 * c.y)) / 22;
        c.trick = a.roll ? 1 : Math.abs(c.steer) > 0.42 ? 2 : 0;
        add(c, 14);
        emit(r, c, 'Air time');
      }
    }
  } else {
    c.air += dt;
    c.vy -= 22 * dt;
    c.y += c.vy * dt;
    if (c.air < 0.23 && !c.trick && Math.abs(c.steer) > 0.52) c.trick = 2;
    const f = clamp((c.air - 0.12) / (c.flight - 0.22), 0, 1);
    const angle = (0.5 - 0.5 * Math.cos(Math.PI * f)) * Math.PI * 2;
    c.spin = c.trick === 2 ? angle : 0;
    c.roll = c.trick === 1 ? angle : 0;
    if (c.y <= 0) {
      if (c.trick && f > 0.995) {
        c.tricks++;
        add(c, 24);
        emit(r, c, c.trick === 1 ? 'Barrel roll' : 'Flat spin');
      }
      c.air = c.vy = c.y = c.roll = c.spin = c.trick = 0;
      c.land = 0.35;
      emit(r, c, 'Land');
    }
  }
  while (c.cp < t.checkpoints.length && prev < t.checkpoints[c.cp] && c.s >= t.checkpoints[c.cp]) {
    c.cp++;
    emit(r, c, 'Checkpoint', c.cp);
  }
  if (c.s >= t.length && c.cp === t.checkpoints.length) c.finish = r.time;
}
function contact(r, a, b) {
  if (a.out || b.out || a.finish || b.finish || Math.abs(a.y - b.y) > 1.3) return;
  const x = a.lane - b.lane,
    z = a.s - b.s;
  if (Math.abs(x) > 2.12 || Math.abs(z) > 4.5) return;
  if (r.cfg.mode === 2 && !a.id && (a.boost > 0.3 || a.v - b.v > 7) && a.v > 20) {
    b.out = 1.7;
    a.knockdowns++;
    add(a, 24);
    emit(r, a, 'Knockdown');
    return;
  }
  if (!a.hit && !b.hit) {
    const delta = a.v - b.v;
    a.v = Math.max(0, a.v - delta * 0.55 - 2);
    b.v = Math.max(0, b.v + delta * 0.55 - 2);
    a.hit = b.hit = 0.32;
    emit(r, a, 'Impact');
  }
  const k = sign(x) * (2.14 - Math.abs(x)) * 0.5;
  a.lane += k;
  b.lane -= k;
  a.vx = sign(x) * 3;
  b.vx = -a.vx;
}
export function tick(r, input = {}, dt = step) {
  if (r.done) return;
  r.time += dt;
  const cs = r.drivers,
    p = r.player;
  for (const c of cs) {
    if (c.finish) continue;
    if (c.out > 0) {
      c.out = Math.max(0, c.out - dt);
      c.v = 28;
      c.lane = 5;
      continue;
    }
    drive(r, c, c.id ? ai(r, c, dt) : input, dt);
    for (const pickup of r.pickups) {
      if (
        pickup.active &&
        Math.abs(pickup.s - c.s) < 1.9 &&
        Math.abs(pickup.lane - c.lane) < 2.35 &&
        c.y < 2.2
      ) {
        pickup.active = false;
        add(c, 32);
        emit(r, c, 'Charge +32');
      }
    }
  }
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) contact(r, cs[i], cs[j]);
  r.rank = 1 + cs.slice(1).filter((c) => (c.finish ? !p.finish || c.finish < p.finish : c.s > p.s)).length;
  r.done = !!p.finish;
}
