import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCourse } from '../src/course.js';
import { grid, step, targets, tick } from '../src/sim.js';

const solo = (options = {}) => grid({ mode: 1, ...options });
const events = (r, name) => r.events.filter((e) => e.name === name);
const near = (value, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(value - expected) < tolerance, `${value} differs from ${expected}`);

function run(r, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / step) && !r.done; i++) {
    tick(r, typeof input === 'function' ? input(r) : input);
  }
}

// A line-following test driver uses the same inputs as the player. No teleport,
// direct position changes or AI handicaps during full-lap checks.
function drive({ course, player: p }) {
  const lane = course.island(p.s + 75) || course.island(p.s) ? 12 : 1;
  const steer = (lane - p.lane - p.vx * 0.2) * 0.22 + course.curvature(p.s + 18) * p.v * p.v * 0.006;
  const launch = p.boostTime < 0 && p.charge > 20 && p.s > 20;
  return { steer, nitro: launch || (p.boostTime > 0.6 && !p.perfect) };
}

for (const track of [0, 1, 2]) {
  test(`track ${track} is a closed loop with reachable pickups, ramps and split lanes`, () => {
    const t = makeCourse(track);
    assert.ok(t.length > 2000);
    assert.equal(t.checkpoints.length, 7);
    t.checkpoints.forEach((s, i) => assert.ok(s > (t.checkpoints[i - 1] ?? 0) && s < t.length));
    assert.ok(t.island(t.length * 0.34) > 0);
    for (let s = -10; s < t.length; s += 7) {
      const a = t.at(s),
        b = t.at(s + t.length),
        side = t.at(s, 3);
      near(a.x, b.x);
      near(a.y, b.y);
      near(a.z, b.z);
      near(Math.hypot(side.x - a.x, side.z - a.z), 3, 0.01);
      assert.ok(Math.abs(t.curvature(s)) < 0.1);
      assert.ok(t.widthAt(s) - t.island(s) > 5);
    }
    for (const p of t.pickups) {
      assert.ok(Math.abs(p.lane) < t.widthAt(p.s) - 1.18);
      if (t.island(p.s) > 0) assert.ok(Math.abs(p.lane) >= t.island(p.s) + 1.14);
    }
    assert.ok(t.ramps.some((ramp) => ramp.roll) && t.ramps.some((ramp) => !ramp.roll));
    for (const ramp of t.ramps) {
      assert.ok(ramp.s > 0 && ramp.s + ramp.length < t.length);
      assert.ok(Math.abs(ramp.lane) + ramp.width / 2 < t.widthAt(ramp.s));
    }
  });

  test(`track ${track} classic is winnable on the stock car and finish is final`, () => {
    const r = grid({ track, difficulty: 1 });
    assert.equal(r.rank, 6);
    run(r, 90, drive);
    assert.ok(r.done && r.player.s >= r.course.length);
    assert.equal(r.rank, 1);
    assert.deepEqual(
      events(r, 'Checkpoint').map((e) => e.value),
      [1, 2, 3, 4, 5, 6, 7],
    );
    assert.ok(events(r, 'Perfect nitro').length > 0);
    assert.ok(events(r, 'Land').length > 0);
    const result = JSON.stringify(r);
    tick(r, { nitro: true, brake: true });
    assert.equal(JSON.stringify(r), result);
  });

  test(`track ${track} AI races to completion while the player waits`, () => {
    const r = grid({ track, difficulty: track });
    const ai = r.drivers.slice(1);
    assert.equal(ai.length, 5);
    const boosted = new Set();
    let passed = false,
      braked = false,
      drifted = false;
    for (let i = 0; i < 75 / step && !ai.every((c) => c.finish); i++) {
      tick(r, { gas: false });
      for (const c of ai) {
        if (c.boost > 0.1) boosted.add(c.id);
        passed ||= c.pass > 0;
        braked ||= c.brake;
        drifted ||= c.drifting;
      }
    }
    assert.equal(boosted.size, 5);
    assert.ok(passed && braked && drifted);
    assert.ok(ai.every((c) => c.finish > 0 && c.cp === 7));
    assert.equal(r.done, false);
    assert.equal(r.player.s, 0);
    run(r, 90);
    assert.equal(r.done, true);
    assert.equal(r.rank, 6);
  });

  test(`track ${track} time trial has no opponents and a reachable target`, () => {
    const r = solo({ track, car: track });
    assert.equal(r.drivers.length, 1);
    run(r, targets[track], drive);
    assert.ok(r.done && r.time < targets[track]);
    assert.equal(r.rank, 1);
    assert.equal(r.player.finish, r.time);
  });
}

test('upgrades apply only to the selected vehicle and difficulty only to AI', () => {
  for (const car of [0, 1, 2]) {
    const easy = grid({ car, difficulty: 0 });
    const tuned = grid({ car, difficulty: 0, upgrade: 5 });
    const hard = grid({ car, difficulty: 2 });
    near(tuned.player.top, easy.player.top * 1.1);
    near(tuned.player.accel, easy.player.accel * 1.25);
    near(hard.player.top, easy.player.top);
    for (const bot of easy.drivers.slice(1)) {
      assert.ok(hard.drivers[bot.id].top > bot.top);
      near(tuned.drivers[bot.id].top, bot.top);
    }
  }
});

test('braking into a turn starts a drift, earns charge and releases with countersteer', () => {
  const r = solo({ mode: 3 });
  assert.equal(r.drivers.length, 1);
  run(r, 1.6);
  const p = r.player,
    charge = p.charge,
    speed = p.v;
  tick(r, { brake: true, steer: 1 });
  assert.ok(p.steer > 0 && p.steer < 1);
  run(r, 0.4, { brake: true, steer: 1 });
  assert.ok(p.drifting && p.slip > 0.2 && p.drift > 5);
  assert.ok(p.charge > charge && p.v < speed && p.v > 0);
  run(r, 0.22, { steer: -1 });
  assert.equal(p.drifting, false);
  run(r, 0.7);
  assert.ok(Math.abs(p.slip) < 0.01);
  run(r, 2, { gas: false, brake: true });
  assert.equal(p.v, 0);
});

test('a second tap only earns perfect nitro in the timing window', () => {
  function boost(delay) {
    const r = solo();
    tick(r, { nitro: true });
    run(r, delay);
    tick(r, { nitro: true });
    return r;
  }
  assert.equal(boost(0.2).player.perfect, false);
  assert.equal(boost(1.1).player.perfect, false);
  const r = boost(0.6);
  assert.equal(r.player.perfect, true);
  tick(r, { nitro: true });
  assert.equal(events(r, 'Perfect nitro').length, 1);
  run(r, 0.3);
  assert.ok(r.player.boost > 0.9);
  const before = r.player.boost;
  tick(r, { brake: true });
  assert.equal(r.player.perfect, false);
  assert.equal(r.player.boostTime, -1);
  assert.ok(r.player.boost > 0 && r.player.boost < before);
  r.player.charge = 0.01;
  tick(r, { nitro: true });
  assert.equal(r.player.charge, 0);
  tick(r, { nitro: true });
  assert.equal(r.player.boostTime, -1);
});

test('a pickup is consumed once, charge is capped, and restart restores the grid', () => {
  const r = solo();
  const pickup = r.pickups[0];
  Object.assign(r.player, { s: pickup.s, lane: pickup.lane, charge: 95 });
  run(r, 0.3, { gas: false });
  assert.equal(r.player.charge, r.player.spec.capacity);
  assert.equal(events(r, 'Charge +32').length, 1);
  assert.equal(pickup.active, false);
  const next = solo();
  assert.ok(next.pickups.every((p) => p.active));
  assert.equal(next.player.s, 0);
  assert.equal(next.time, 0);
});

for (const [index, steer, trick] of [
  [0, 0, null],
  [0, 0.9, 'Flat spin'],
  [1, 0, 'Barrel roll'],
]) {
  test(`${trick || 'straight jump'} earns nitro and settles without bouncing`, () => {
    const r = solo(),
      p = r.player,
      ramp = r.course.ramps[index];
    Object.assign(p, { s: ramp.s - 0.2, v: 67, lane: ramp.lane, charge: 0 });
    p.cp = r.course.checkpoints.filter((s) => s < p.s).length;
    let height = 0,
      roll = 0,
      spin = 0;
    for (let i = 0; i < 2 / step; i++) {
      tick(r, { steer: i < 50 ? steer : 0 });
      assert.ok(p.y >= 0);
      height = Math.max(height, p.y);
      spin = Math.max(spin, p.spin);
      roll = Math.max(roll, p.roll);
    }
    assert.ok(height > ramp.height);
    near(spin, trick === 'Flat spin' ? 2 * Math.PI : 0);
    near(roll, trick === 'Barrel roll' ? 2 * Math.PI : 0);
    assert.equal(events(r, 'Air time').length, 1);
    assert.equal(events(r, 'Land').length, 1);
    assert.equal(p.tricks, trick ? 1 : 0);
    if (trick) assert.equal(events(r, trick).length, 1);
    assert.equal(p.charge, trick ? 38 : 14);
    assert.deepEqual([p.y, p.air, p.vy, p.roll, p.spin], [0, 0, 0, 0, 0]);
  });
}

test('outer rails and the split divider block both sides and damp repeated impacts', () => {
  for (const side of [1, -1])
    for (const fork of [false, true]) {
      const r = solo(),
        p = r.player,
        t = r.course;
      p.s = fork ? 0.34 * t.length : 0;
      p.lane = side * (fork ? 2 : t.widthAt(p.s));
      p.v = 55;
      tick(r);
      assert.ok(p.v < 50 && p.hit > 0);
      assert.equal(Math.sign(p.lane), side);
      assert.ok(Math.abs(p.lane) <= t.widthAt(p.s) - 1);
      if (fork) assert.ok(Math.abs(p.lane) > t.island(p.s) + 1);
      run(r, 0.25, { steer: fork ? -side : side });
      assert.equal(events(r, 'Barrier').length, 1);
    }
});

test('the same impact separates classic cars and temporarily removes a knockdown rival', () => {
  for (const mode of [0, 2]) {
    const r = grid({ mode }),
      p = r.player,
      bot = r.drivers[1];
    p.v = 45;
    Object.assign(bot, { lane: 0, s: 4, v: 15 });
    tick(r);
    if (mode === 0) {
      assert.ok(p.v < 45 && bot.v > 15);
      assert.ok(Math.abs(p.lane - bot.lane) > 2.1);
      assert.equal(events(r, 'Impact').length, 1);
      assert.equal(bot.out, 0);
    } else {
      assert.equal(p.knockdowns, 1);
      assert.equal(events(r, 'Knockdown').length, 1);
      assert.ok(bot.out > 0);
      const stopped = bot.s;
      run(r, 1);
      assert.equal(bot.s, stopped);
      run(r, 1);
      assert.equal(bot.out, 0);
      assert.ok(bot.s > stopped);
    }
  }
});

test('skipping a gate cannot generate a finish', () => {
  const r = solo();
  r.player.s = r.course.checkpoints[0] + 5;
  run(r, 65);
  assert.equal(r.player.cp, 0);
  assert.equal(r.done, false);
});
