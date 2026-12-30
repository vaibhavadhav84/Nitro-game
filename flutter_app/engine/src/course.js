// Coordinates are metres. Positive lateral displacement points to the driver's right.
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const routes = [
  [
    [0, 0],
    [0, 180],
    [-28, 311],
    [-175, 420],
    [-360, 430],
    [-466, 312],
    [-645, 260],
    [-691, 102],
    [-568, 10],
    [-392, 35],
    [-291, -56],
    [-321, -197],
    [-236, -303],
    [-75, -270],
    [0, -137],
  ],
  [
    [0, 0],
    [0, 180],
    [-94, 334],
    [-292, 374],
    [-459, 466],
    [-637, 416],
    [-620, 251],
    [-436, 119],
    [-486, 47],
    [-660, -24],
    [-674, -202],
    [-502, -295],
    [-346, -178],
    [-259, -120],
    [-139, -241],
    [-38, -180],
    [0, -100],
  ],
  [
    [0, 0],
    [0, 168],
    [-97, 287],
    [-305, 285],
    [-371, 364],
    [-315, 466],
    [-443, 515],
    [-669, 398],
    [-627, 206],
    [-421, 108],
    [-454, 32],
    [-640, 27],
    [-708, -132],
    [-557, -257],
    [-413, -202],
    [-278, -98],
    [-174, -200],
    [-47, -238],
    [0, -140],
  ],
];
export function makeCourse(id = 0) {
  const points = routes[id],
    n = points.length,
    samples = [];
  let length = 0,
    prev;
  for (let j = 0; j <= n * 160; j++) {
    const i = Math.floor(j / 160),
      t = (j % 160) / 160;
    function coord(axis) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n][axis]);
      return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    }
    const x = coord(0),
      z = coord(1);
    if (prev) length += Math.hypot(x - prev.x, z - prev.z);
    samples.push((prev = { x, z, s: length }));
  }
  const count = Math.ceil(length),
    step = length / count,
    path = [];
  for (let k = 0, i = 1; k < count; k++) {
    const s = k * step;
    while (samples[i].s < s) i++;
    const a = samples[i - 1],
      b = samples[i],
      f = (s - a.s) / (b.s - a.s);
    const phase = (s / length) * Math.PI * 2;
    path.push({
      x: a.x + (b.x - a.x) * f,
      z: a.z + (b.z - a.z) * f,
      y: (1 - Math.cos(phase)) * (6 + id * 4 + 4 * Math.sin(phase * 3)),
    });
  }
  path.forEach((p, i) => {
    const a = path[(i - 3 + count) % count],
      b = path[(i + 3) % count];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    p.dx = (b.x - a.x) / d;
    p.dz = (b.z - a.z) / d;
  });
  function at(s, offset = 0) {
    const k = (((s % length) + length) % length) / step,
      i = Math.floor(k),
      t = k - i;
    const a = path[i % count],
      b = path[(i + 1) % count];
    const dx = a.dx + (b.dx - a.dx) * t,
      dz = a.dz + (b.dz - a.dz) * t;
    return {
      x: a.x + (b.x - a.x) * t - dz * offset,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t + dx * offset,
      yaw: Math.atan2(dx, dz),
    };
  }
  function curvature(s, span = 14) {
    const a = at(s - span).yaw - at(s + span).yaw;
    return Math.atan2(Math.sin(a), Math.cos(a)) / (2 * span);
  }
  const fork = length * 0.34;
  const shape = (s, span) => clamp((span - Math.abs(s - fork)) / 50, 0, 1);
  const ramps = [
    { s: 146, lane: 0, width: 9, length: 23, height: 3.6, roll: false },
    { s: length * 0.49, lane: -4, width: 8, length: 21, height: 4.1, roll: true },
    { s: length * 0.755, lane: 3.8, width: 8, length: 24, height: 4.2, roll: false },
  ];
  return {
    id,
    length,
    at,
    curvature,
    halfWidth: 11,
    ramps,
    widthAt: (s) => 11 + 8 * shape(s, 178),
    island: (s) => 7 * shape(s, 122),
    checkpoints: Array.from({ length: 7 }, (_, i) => (length * (i + 1)) / 8),
    pickups: Array.from({ length: 15 }, (_, i) => ({
      s: ((i + 0.5) * length) / 15,
      lane: [0, -5, 5, 0, 5, -11, 0, 5, -5, 4, -4, 0, 5, -5, 0][i],
    })),
  };
}
