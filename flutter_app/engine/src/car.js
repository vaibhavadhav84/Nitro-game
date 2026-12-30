import * as THREE from 'three';

// Measurements are in metres, measured forward (+Z) from the car's centre.
// Each body station gives Z, half breadth, centre deck Y and fender peak Y.
const shapes = [
  {
    stations: [
      [-2.26, 0.955, 0.877, 0.879],
      [-2.04, 1.027, 0.886, 0.936],
      [-1.45, 1.066, 0.867, 0.968],
      [-0.7, 1, 0.824, 0.878],
      [0, 0.957, 0.788, 0.812],
      [0.88, 0.988, 0.766, 0.841],
      [1.45, 1.047, 0.71, 0.906],
      [1.93, 1.013, 0.634, 0.811],
      [2.3, 0.888, 0.56, 0.645],
    ],
    axles: [-1.425, 1.43],
    cabin: [-1.63, -0.61, 0.075, 1.11],
    height: 1.245,
    radius: 0.356,
    exhaust: [0.694, 0.338],
    spokes: 5,
  },
  {
    stations: [
      [-2.31, 0.94, 0.99, 1.0],
      [-2, 1.008, 0.994, 1.041],
      [-1.42, 1.03, 0.98, 1.05],
      [-0.86, 0.98, 0.942, 0.982],
      [0, 0.949, 0.904, 0.93],
      [0.72, 0.96, 0.91, 0.924],
      [1.42, 0.996, 0.89, 0.954],
      [2.06, 0.968, 0.836, 0.885],
      [2.38, 0.91, 0.771, 0.81],
    ],
    axles: [-1.412, 1.47],
    cabin: [-1.75, -0.89, 0.025, 0.832],
    height: 1.368,
    radius: 0.37,
    exhaust: [0.72, 0.298],
    spokes: 8,
  },
  {
    stations: [
      [-2.365, 0.9, 0.775, 0.828],
      [-2.03, 1.027, 0.833, 0.915],
      [-1.49, 1.075, 0.79, 0.931],
      [-0.72, 0.998, 0.754, 0.861],
      [0.04, 0.926, 0.728, 0.785],
      [1.09, 1.019, 0.657, 0.887],
      [1.53, 1.046, 0.617, 0.91],
      [2, 1, 0.552, 0.746],
      [2.345, 0.842, 0.445, 0.506],
    ],
    axles: [-1.48, 1.46],
    cabin: [-1.925, -0.558, 0.174, 1.368],
    height: 1.184,
    radius: 0.354,
    exhaust: [0.148, 0.459],
    spokes: 6,
  },
];

function finish(hex, roughness, metalness, emission = 0, tint = 0) {
  return { rgb: new THREE.Color(hex).toArray(), params: [roughness, metalness, emission, tint] };
}
const paint = finish(0xffffff, 0.203, 0.41, 0, 1);
const lip = finish(0xcad2d9, 0.255, 0.48, 0, 1);
const black = finish(0x070b13, 0.55, 0.04);
const rubber = finish(0x191a20, 0.82, 0.06);
const carbon = finish(0x1a202a, 0.325, 0.49);
const alloy = finish(0xb6c5d6, 0.238, 0.83);
const steel = finish(0x626775, 0.37, 0.68);
const darkMetal = finish(0x333844, 0.24, 0.75);
const glass = finish(0x0c182d, 0.099, 0.42);
const redLens = finish(0x6b0523, 0.168, 0.3, -0.26);
const lamp = finish(0xff0725, 0.25, 0.1, -2.95);
const runningLight = finish(0x9ae3ff, 0.25, 0.2, 3.5);
const indicator = finish(0xff750f, 0.26, 0.06, 1.4);
const brakeDisc = finish(0xbec5cc, 0.5, 0.62);
const caliper = finish(0xff4421, 0.31, 0.44);
const mix = (a, b, u) => a + (b - a) * u;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const TAU = Math.PI * 2;

// One indexed material stream for everything bolted to the chassis and one
// instanced stream for rotating parts. Keeping the finish per vertex lets the
// rims, glazing and LEDs share a draw with the body, including on mobile.
class Builder {
  p = [];
  c = [];
  s = [];
  i = [];
  vertex(p, m) {
    this.p.push(...p);
    this.c.push(...m.rgb);
    this.s.push(...m.params);
  }
  grid(nx, ny, fn, m) {
    const start = this.p.length / 3;
    for (let j = 0; j <= ny; ++j) {
      for (let i = 0; i <= nx; ++i) {
        this.vertex(fn(i / nx, j / ny, i, j), m);
        if (!i || !j) continue;
        const n = start + j * (nx + 1) + i;
        this.i.push(n - nx - 2, n - nx - 1, n, n - nx - 2, n, n - 1);
      }
    }
  }
  panel(points, m) {
    const start = this.p.length / 3;
    for (const p of points) this.vertex(p, m);
    for (let j = 2; j < points.length; j++) this.i.push(start, start + j - 1, start + j);
  }
  strip(a, b, m) {
    this.grid(a.length - 1, 1, (_, v, i) => (v ? b : a)[i], m);
  }
  block(x, y, z, w, h, d, m) {
    const p = [];
    for (let i = 0; i < 8; i++)
      p.push([x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? d : -d) / 2]);
    for (const corners of [
      [0, 1, 3, 2],
      [4, 6, 7, 5],
      [0, 4, 5, 1],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 5, 7, 3],
    ]) {
      this.panel(
        corners.map((i) => p[i]),
        m,
      );
    }
  }
  // Parallel transport keeps thin trim aligned even around a tight bend.
  tube(points, r, m, segments = 5) {
    const p = points.map((k) => new THREE.Vector3(...k));
    const frames = [];
    let prev;
    for (let j = 0; j < p.length; j++) {
      const t = p[Math.min(j + 1, p.length - 1)]
        .clone()
        .sub(p[Math.max(j - 1, 0)])
        .normalize();
      if (!prev) prev = Math.abs(t.y) > 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const b = t.clone().cross(prev).normalize();
      prev = b.clone().cross(t).normalize();
      frames.push({ a: prev, b });
    }
    this.grid(
      segments,
      p.length - 1,
      (u, v, i, j) => {
        const { a, b } = frames[j];
        return p[j]
          .clone()
          .addScaledVector(a, r * Math.cos(TAU * u))
          .addScaledVector(b, r * Math.sin(TAU * u))
          .toArray();
      },
      m,
    );
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('finish', new THREE.Float32BufferAttribute(this.s, 4));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}

function coachwork(tint, brake) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.carPaint = tint;
    shader.uniforms.braking = brake;
    shader.vertexShader =
      'attribute vec4 finish; varying vec4 vFinish;\n' +
      shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvFinish=finish;');
    shader.fragmentShader =
      'varying vec4 vFinish; uniform vec3 carPaint; uniform float braking;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.), carPaint, vFinish.w);',
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFinish.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFinish.y;')
        .replace(
          '#include <emissivemap_fragment>',
          `
        float led = vFinish.z;
        totalEmissiveRadiance += diffuseColor.rgb * (led < 0.0 ? -led * (1.0 + 3.0 * braking) : led);
        totalEmissiveRadiance += vec3(.55,.07,.04) * braking * max(0., -led);
        totalEmissiveRadiance += diffuseColor.rgb * vFinish.w * .11;`,
        );
  };
  return mat;
}

function series(n, fn) {
  return Array.from({ length: n + 1 }, (_, i) => fn(i / n, i));
}

// Cubic Hermite interpolation of width and deck elevation. The same section
// function drives the bonnet, pillars, vents and wheel arches so they fit.
function section(knots, z, k) {
  const N = knots.length - 1;
  let i = 0;
  while (i < N - 1 && z > knots[i + 1][0]) i++;
  const a = knots[Math.max(0, i - 1)],
    b = knots[i],
    c = knots[i + 1],
    d = knots[Math.min(N, i + 2)];
  const span = c[0] - b[0],
    t = clamp01((z - b[0]) / span);
  return (
    mix(b[k], c[k], smooth(t)) +
    t * (1 - t) * span * (((1 - t) * (c[k] - a[k])) / (c[0] - a[0]) - (t * (d[k] - b[k])) / (d[0] - b[0]))
  );
}

function chassis(id, low) {
  const b = new Builder(),
    shape = shapes[id];
  const { stations, axles, radius, cabin, height } = shape;
  const coupe = id === 1,
    hyper = id === 2;
  const rear = stations[0][0],
    nose = stations[stations.length - 1][0];
  const width = (z) => section(stations, z, 1);
  const zEdge = (z, u) =>
    z - Math.sign(z) * smooth((Math.abs(z) - 1.94) / 0.43) * u ** 4 * (coupe ? 0.115 : 0.19);
  const top = (z, frac, up = 0) => {
    const u = Math.abs(frac);
    const y =
      mix(section(stations, z, 2), section(stations, z, 3), smooth((u - 0.4) / 0.44)) -
      0.08 * smooth((u - 0.87) / 0.135) +
      0.014 * Math.cos(u * 4);
    return [width(z) * frac, y + up, zEdge(z, u)];
  };
  const side = (s, z, y, offset = 0) => {
    const tuck =
      0.047 * smooth((0.67 - y) / 0.5) + 0.051 * smooth((0.47 - y) / 0.25) * smooth(1.3 - Math.abs(z));
    return [s * (width(z) - tuck + offset), y, zEdge(z, 1)];
  };
  const N = low ? 6 : 12;
  const archR = radius + 0.045;
  const joints = [rear, axles[0] - archR, axles[0] + archR, axles[1] - archR, axles[1] + archR, nose];
  const floor = 0.145;
  b.block(0, 0.191, 0, 1.47, 0.114, 4.13, black);

  for (const s of [-1, 1]) {
    // Continuous bonnet and muscular rear haunches, with a flared arch return.
    b.grid(low ? 9 : 17, low ? 22 : 42, (u, v) => top(mix(rear, nose, v), s * u), paint);
    for (let n = 0; n < 5; n++) {
      const arch = n % 2 === 1,
        count = arch ? N * 2 : n === 2 ? N : 4;
      const zAt = (u) => mix(joints[n], joints[n + 1], arch ? 0.5 - 0.5 * Math.cos(Math.PI * u) : u);
      const base = (u) => (arch ? radius + archR * Math.sin(Math.PI * u) : floor);
      b.grid(
        count,
        5,
        (u, v) => {
          const z = zAt(u),
            contour = top(z, s);
          const y = mix(base(u), contour[1], v);
          const p = side(s, z, y, Math.sin(Math.PI * v) * 0.016);
          p[0] = mix(p[0], contour[0], v * v);
          return p;
        },
        paint,
      );
      if (arch) {
        const path = series(count, (u) => side(s, zAt(u), base(u), 0.009));
        path.unshift(side(s, zAt(0), floor, 0.009));
        path.push(side(s, zAt(1), floor, 0.009));
        b.strip(
          path,
          path.map(([x, y, z]) => [s * 0.665, y, z]),
          black,
        );
        b.tube(path, 0.014, lip, 4);
        b.panel(
          path.map(([x, y, z]) => [s * 0.665, y, z]),
          black,
        );
      }
    }

    const lo = joints[2],
      hi = joints[3];
    const skirt = [
      [lo, 0.25],
      [lo + 0.44, 0.17],
      [hi - 0.11, 0.17],
      [hi, 0.205],
    ];
    b.strip(
      skirt.map(([z, y]) => side(s, z, y, 0.052)),
      skirt.map(([z]) => side(s, z, 0.105, 0.059)),
      carbon,
    );
    b.tube(
      skirt.map(([z, y]) => side(s, z, y + 0.012, 0.057)),
      0.014,
      lip,
      4,
    );
    const door = (pts) => pts.map(([z, y, dx = 0.02]) => side(s, z, y, dx));
    if (!coupe) {
      const inlet = door([
        [lo + 0.034, 0.718],
        [lo + 0.64, 0.597],
        [lo + 0.27, 0.247],
        [lo + 0.048, 0.232],
      ]);
      b.panel(inlet, black);
      b.tube(inlet.slice(0, 3), 0.017, lip, 4);
      b.panel(
        door([
          [lo + 0.065, 0.636, 0.044],
          [lo + 0.31, 0.59, 0.039],
          [lo + 0.115, 0.365, 0.044],
        ]),
        carbon,
      );
      b.tube(
        door([
          [lo + 0.22, 0.233, 0.064],
          [lo + 0.65, 0.565, 0.04],
          [hi - 0.02, 0.681, 0.019],
        ]),
        0.014,
        paint,
        4,
      );
      b.tube(
        door([
          [lo + 0.07, 0.672, 0.06],
          [lo + 0.09, 0.27, 0.06],
        ]),
        0.012,
        darkMetal,
        4,
      );
    }
    const doorBack = lo + (coupe ? 0.11 : 0.595);
    b.tube(
      door([
        [doorBack - 0.02, 0.84],
        [doorBack, 0.63, 0.027],
        [doorBack + 0.02, 0.329, 0.033],
        [doorBack + 0.13, 0.26, 0.031],
        [hi - 0.14, 0.269, 0.027],
        [hi - 0.08, 0.369, 0.029],
        [hi - 0.085, 0.807, 0.017],
      ]),
      0.006,
      black,
      4,
    );
    b.tube(
      door([
        [doorBack + 0.062, 0.719, 0.022],
        [doorBack + 0.195, 0.724, 0.022],
      ]),
      0.014,
      darkMetal,
    );
    b.tube(
      door([
        [joints[4] + 0.02, 0.484],
        [joints[4] + 0.146, 0.502],
      ]),
      0.012,
      indicator,
    );

    // Creases, air extractors and dual stripes on the long-bonnet coupe.
    for (const u of [0.61, 0.39]) {
      b.tube(
        series(N, (t) => top(mix(cabin[3], nose - 0.1, t), s * (u - 0.13 * t), 0.004)),
        u > 0.5 ? 0.007 : 0.012,
        u > 0.5 ? darkMetal : paint,
        4,
      );
    }
    if (coupe) {
      for (const [start, end] of [
        [rear, cabin[0]],
        [cabin[3], nose],
      ]) {
        b.grid(3, N, (u, v) => top(mix(start, end, v), s * (0.035 + 0.185 * u), 0.008), carbon);
      }
    } else {
      b.grid(
        4,
        N,
        (u, v) =>
          top(mix(cabin[3] + 0.09, nose - 0.36, v), s * mix(0.188 + v * 0.1, 0.44 - v * 0.103, u), 0.009),
        black,
      );
      for (let i = 0; i < (low ? 2 : 4); i++) {
        const v = 0.105 * i + 0.055;
        b.tube(
          series(4, (u) =>
            top(mix(cabin[3] + 0.09, nose - 0.36, v), s * mix(0.208 + v * 0.1, 0.42 - v * 0.103, u), 0.018),
          ),
          0.013,
          darkMetal,
          4,
        );
      }
      const n = hyper ? 4 : 3;
      for (let i = 0; i < n; i++) {
        b.tube(
          series(4, (u) => top(axles[0] - 0.21 + i * 0.087 + 0.14 * u, s * (0.592 + 0.19 * u), 0.009)),
          0.019,
          carbon,
          4,
        );
      }
    }
  }

  // A wraparound greenhouse. A and C pillars have separate profiles, and
  // their outer seams continue along the shoulder all the way to the deck.
  const [tail, back, front, cowl] = cabin;
  const roofPeak = (back + front) / 2;
  const edgeWidth = coupe ? 0.633 : hyper ? 0.524 : 0.574;
  const roofKnots = [
    [tail, top(tail, 0)[1] - 0.012, 0.646],
    [back - 0.195, height - 0.084, edgeWidth + 0.018],
    [back, height - 0.018, edgeWidth],
    [roofPeak, height, edgeWidth],
    [front, height - 0.019, edgeWidth],
    [front + 0.175, height - 0.076, edgeWidth + 0.029],
    [cowl, top(cowl, 0)[1] - 0.011, 0.747],
  ];
  function canopy(z, u) {
    const center = section(roofKnots, z, 1);
    const x = u * section(roofKnots, z, 2);
    const base = top(z, x / width(z))[1];
    return [x, Math.max(base + 0.006, center - 0.052 * u * u), z];
  }
  for (const [from, to, material] of [
    [tail, back, glass],
    [back, front, hyper ? carbon : paint],
    [front, cowl, glass],
  ]) {
    b.grid(N + 2, N, (u, v) => canopy(mix(from, to, v), 2 * u - 1), material);
    for (const z of [from, to])
      b.tube(
        series(N, (u) => canopy(z, 2 * u - 1)),
        0.012,
        carbon,
        4,
      );
  }
  if (!coupe) {
    for (let j = 1; j <= 5; j++) {
      const z = mix(tail, back, j * 0.123);
      b.tube(
        series(N, (u) => canopy(z, 1.88 * u - 0.94)),
        0.026,
        carbon,
        4,
      );
    }
  }
  for (const s of [-1, 1]) {
    function window(z, t) {
      const a = canopy(z, s),
        p = top(z, s * 0.828, 0.004);
      return [mix(a[0], p[0], t) + s * 0.023 * Math.sin(t * Math.PI), mix(a[1], p[1], t), z];
    }
    const corner = back - (coupe ? 0.26 : 0.176);
    for (const [from, to, m] of [
      [tail, corner, paint],
      [corner, cowl - 0.115, glass],
      [cowl - 0.115, cowl, paint],
    ]) {
      b.grid(N, 4, (u, v) => window(mix(from, to, u), v), m);
    }
    b.tube(
      series(N * 2, (v) => window(mix(corner, cowl - 0.115, v), 1)),
      0.018,
      carbon,
    );
    b.tube(
      series(N * 2, (v) => window(mix(corner, cowl - 0.115, v), 0)),
      0.032,
      paint,
    );
    b.tube(
      series(N, (u) => window(mix(tail, corner, u), 0)),
      0.037,
      paint,
    );
    b.tube(
      series(N, (u) => window(mix(back, corner, u), u)),
      0.022,
      carbon,
    );
    if (coupe) b.tube([window(back + 0.1, 0), window(back + 0.09, 1)], 0.033, black);
    // Mirror stalk and tapered aerodynamic body.
    const p = window(front + 0.315, 0.86);
    const y = p[1] + 0.076,
      z = p[2] - 0.11;
    b.tube([p, [s * 0.939, y, z]], 0.023, carbon);
    b.grid(
      10,
      6,
      (u, v) => {
        const r = Math.sin(Math.PI * v);
        return [
          s * (0.976 + 0.135 * Math.cos(Math.PI * v)),
          y + 0.056 * r * Math.sin(TAU * u),
          z + 0.084 * r * Math.cos(TAU * u),
        ];
      },
      paint,
    );
    b.panel(
      [
        [0.88 * s, y - 0.022, z - 0.068],
        [0.907 * s, y + 0.03, z - 0.071],
        [1.064 * s, y + 0.027, z - 0.065],
        [1.053 * s, y - 0.021, z - 0.069],
      ],
      darkMetal,
    );
    b.tube(
      [
        [s * 0.959, y, z + 0.083],
        [s * 1.065, y, z + 0.06],
      ],
      0.008,
      runningLight,
      4,
    );
  }

  for (const sign of [-1, 1]) {
    const end = sign === 1 ? nose : rear;
    const half = width(end);
    const pt = (x, y, d = 0.017) => [x * half, y, zEdge(end, x) + d * sign];
    const fp = (poly, m, d) =>
      b.panel(
        poly.map(([x, y]) => pt(x, y, d)),
        m,
      );
    const rail = (pts, m, r, d) =>
      b.tube(
        pts.map(([x, y]) => pt(x, y, d)),
        r,
        m,
      );
    b.grid(
      N * 2,
      5,
      (u, v) => {
        const f = 2 * u - 1,
          edge = top(end, f),
          bottom = side(f, end, floor);
        return [mix(bottom[0], edge[0], v), mix(floor, edge[1], v), edge[2]];
      },
      paint,
    );
    // Carbon valance, with chamfered corner extensions.
    const z0 = (x, d) => zEdge(end, x) + sign * d;
    b.grid(
      N * 2,
      1,
      (u, v) => {
        const f = 2 * u - 1;
        return [half * f * 1.08, 0.108 + 0.037 * v + 0.025 * f ** 4, z0(f, 0.095)];
      },
      carbon,
    );
    b.grid(
      N * 2,
      1,
      (u, v) => {
        const f = 2 * u - 1;
        return [half * f * 1.08, 0.145 + 0.025 * f ** 4, z0(f, mix(-0.378, 0.095, v))];
      },
      darkMetal,
    );

    if (sign < 0) {
      const h = coupe ? 0.845 : hyper ? 0.673 : 0.756;
      for (const s of [-1, 1]) {
        const panel = (p, m, d) =>
          fp(
            p.map(([x, y]) => [s * x, y]),
            m,
            d,
          );
        const line = (p, m, r, d) =>
          rail(
            p.map(([x, y]) => [s * x, y]),
            m,
            r,
            d,
          );
        panel(
          [
            [0, h + 0.043],
            [0.46, h + 0.035],
            [0.75, h + 0.042],
            [0.916, h + 0.018],
            [0.95, h - 0.014],
            [0.829, h - 0.182],
            [0.57, h - 0.25],
            [0, h - 0.202],
          ],
          black,
          0.019,
        );
        // Recessed backlight pods and separate LED signatures on each model.
        const lampShape = coupe
          ? [
              [0.4, h - 0.037],
              [0.625, h - 0.041],
              [0.88, h - 0.018],
              [0.864, h - 0.158],
              [0.63, h - 0.17],
              [0.4, h - 0.164],
            ]
          : [
              [0.205, h - 0.047],
              [0.525, h - 0.021],
              [0.74, h + 0.002],
              [0.907, h - 0.006],
              [0.816, h - 0.127],
              [0.61, h - 0.138],
              [0.409, h - 0.117],
            ];
        panel(lampShape, redLens, 0.039);
        if (coupe) {
          for (const x of [0.44, 0.592, 0.748]) {
            line(
              [
                [x, h - 0.14],
                [x + 0.024, h - 0.052],
                [x + 0.106, h - 0.054],
                [x + 0.083, h - 0.143],
              ],
              lamp,
              0.015,
              0.054,
            );
          }
        } else if (hyper) {
          line(
            [
              [0, h - 0.085],
              [0.32, h - 0.055],
              [0.58, h - 0.049],
              [0.76, h - 0.086],
              [0.893, h - 0.007],
            ],
            lamp,
            0.016,
            0.057,
          );
          line(
            [
              [0.48, h - 0.097],
              [0.763, h - 0.13],
              [0.877, h - 0.073],
            ],
            lamp,
            0.012,
            0.059,
          );
        } else {
          line(
            [
              [0, h - 0.071],
              [0.312, h - 0.067],
              [0.56, h - 0.035],
              [0.761, h - 0.021],
              [0.874, h - 0.026],
              [0.795, h - 0.101],
              [0.609, h - 0.111],
              [0.472, h - 0.089],
            ],
            lamp,
            0.017,
            0.058,
          );
          line(
            [
              [0.69, h - 0.055],
              [0.771, h - 0.048],
            ],
            lamp,
            0.014,
            0.065,
          );
        }
        const y = hyper ? 0.395 : 0.437;
        panel(
          [
            [0, y],
            [0.49, y + 0.01],
            [0.822, y + 0.029],
            [0.96, 0.225],
            [0.89, 0.133],
            [0, 0.123],
          ],
          carbon,
          0.04,
        );
        panel(
          [
            [0, y - 0.034],
            [0.479, y - 0.033],
            [0.796, y + 0.004],
            [0.899, 0.223],
            [0.619, 0.187],
            [0, 0.194],
          ],
          black,
          0.054,
        );
        line(
          [
            [0.565, 0.222],
            [0.818, 0.239],
          ],
          lamp,
          0.01,
          0.082,
        );
        for (let i = 0; i < 3; i++)
          b.block(s * (0.119 + i * 0.129), 0.188, end - 0.048, 0.021, 0.177, 0.223, darkMetal);
        for (let i = 0; i < 3; i++)
          line(
            [
              [0.13, h - 0.115 - i * 0.027],
              [0.35, h - 0.112 - i * 0.029],
            ],
            darkMetal,
            0.006,
            0.03,
          );
      }
      if (!hyper) {
        fp(
          [
            [-0.201, 0.301],
            [-0.201, 0.454],
            [0.201, 0.454],
            [0.201, 0.301],
          ],
          darkMetal,
          0.088,
        );
        fp(
          [
            [-0.181, 0.317],
            [-0.181, 0.44],
            [0.181, 0.44],
            [0.181, 0.317],
          ],
          black,
          0.092,
        );
        for (let i = -1; i <= 1; i++)
          rail(
            [
              [i * 0.076 - 0.035, 0.401],
              [i * 0.076 + 0.021, 0.401],
              [i * 0.076 + 0.001, 0.35],
              [i * 0.076 - 0.049, 0.35],
              [i * 0.076 - 0.035, 0.401],
            ],
            alloy,
            0.007,
            0.1,
          );
      }
      const [ex, ey] = shape.exhaust;
      for (const s of [-1, 1]) {
        const rim = (r, depth) =>
          series(12, (t) =>
            pt((s * ex + r * 1.22 * Math.cos(TAU * t)) / half, ey + r * 0.809 * Math.sin(TAU * t), depth),
          );
        b.strip(rim(0.114, 0.088), rim(0.103, 0.157), darkMetal);
        b.strip(rim(0.103, 0.157), rim(0.089, 0.156), alloy);
        b.panel(rim(0.089, 0.154), black);
        b.strip(rim(0.076, 0.155), rim(0.063, 0.156), carbon);
      }
      // Chromed folded fin insignia.
      for (const s of [-1, 1]) {
        fp(
          [
            [0, h - 0.171],
            [s * 0.084, h - 0.102],
            [s * 0.036, h - 0.108],
            [0, h - 0.14],
          ],
          alloy,
          0.055,
        );
      }
    } else {
      const h = coupe ? 0.707 : hyper ? 0.407 : 0.519;
      for (const s of [-1, 1]) {
        const panel = (p, m, d) =>
          fp(
            p.map(([x, y]) => [s * x, y]),
            m,
            d,
          );
        const line = (p, m, r, d) =>
          rail(
            p.map(([x, y]) => [s * x, y]),
            m,
            r,
            d,
          );
        panel(
          [
            [0, h - 0.108],
            [0.378, h - 0.096],
            [0.514, 0.166],
            [0, 0.172],
          ],
          black,
          0.026,
        );
        panel(
          [
            [0.5, h - 0.113],
            [0.861, h - 0.097],
            [0.932, 0.211],
            [0.628, 0.172],
          ],
          black,
          0.037,
        );
        panel(
          [
            [0.329, h - 0.063],
            [0.508, h + 0.009],
            [0.789, h + 0.045],
            [0.911, h + 0.033],
            [0.858, h - 0.053],
            [0.468, h - 0.077],
          ],
          carbon,
          0.028,
        );
        line(
          [
            [0.424, h - 0.041],
            [0.551, h - 0.002],
            [0.755, h + 0.018],
            [0.876, h + 0.015],
            [0.846, h - 0.033],
          ],
          runningLight,
          0.017,
          0.047,
        );
        if (!low)
          for (const x of [0.581, 0.657, 0.736])
            line(
              [
                [x, h - 0.048],
                [x + 0.038, h - 0.024],
              ],
              runningLight,
              0.012,
              0.047,
            );
        for (let i = 0; i < 3; i++) {
          const y = mix(0.214, h - 0.123, (i + 0.5) / 3);
          line(
            [
              [0.67, y - 0.01],
              [0.863, y],
            ],
            darkMetal,
            0.009,
            0.054,
          );
          line(
            [
              [0, y],
              [0.38, y],
            ],
            carbon,
            0.009,
            0.033,
          );
        }
        if (coupe)
          panel(
            [
              [0.034, h - 0.093],
              [0.215, h - 0.093],
              [0.215, 0.79],
              [0.034, 0.79],
            ],
            carbon,
            0.02,
          );
      }
    }
  }

  // The active-looking wing and the low lip have different span and rake.
  const wingY = hyper ? 1.104 : coupe ? 1.044 : 0.982,
    wingZ = rear + 0.092;
  for (const s of [-1, 1]) {
    if (!coupe)
      b.panel(
        [
          [s * 0.572, wingY, wingZ],
          [s * 0.572, wingY, wingZ + 0.092],
          [s * 0.572, 0.825, wingZ + 0.29],
          [s * 0.572, 0.825, wingZ + 0.128],
        ],
        carbon,
      );
    const wing = (t, v) => [
      t * s * (hyper ? 1.036 : 0.944),
      wingY + 0.054 * t ** 3 - 0.032 * v,
      wingZ + 0.083 * t * t + v * (hyper ? 0.269 : 0.132),
    ];
    b.grid(7, 2, wing, coupe ? paint : carbon);
    b.tube(
      series(7, (t) => wing(t, 0)),
      0.017,
      hyper ? lip : darkMetal,
    );
    b.tube(
      series(7, (t) => wing(t, 1)),
      0.018,
      carbon,
    );
    if (hyper) {
      const x = s * 1.036;
      b.panel(
        [
          [x, 1.19, wingZ],
          [x, 1.17, wingZ + 0.292],
          [x, 1.078, wingZ + 0.443],
          [x, 1.027, wingZ + 0.049],
        ],
        paint,
      );
    }
  }
  return b.geometry();
}

function rollingStock(shape, low) {
  const b = new Builder();
  const r = shape.radius;
  const n = low ? 16 : 32;
  const ring = (x, h) => series(n, (t) => [x, h * Math.cos(TAU * t), h * Math.sin(TAU * t)]);
  const turn = (a, c, m) => b.strip(ring(...a), ring(...c), m);
  const tire = [
    [-0.153, 0.722 * r],
    [-0.148, 0.918 * r],
    [-0.115, r],
    [0.099, r],
    [0.139, 0.966 * r],
    [0.153, 0.877 * r],
    [0.15, 0.773 * r],
  ];
  tire.slice(1).forEach((v, i) => turn(tire[i], v, rubber));
  turn([0.15, 0.772 * r], [0.152, 0.735 * r], alloy);
  turn([0.152, 0.735 * r], [0.131, 0.694 * r], darkMetal);
  turn([0.131, 0.694 * r], [-0.1, 0.694 * r], black);
  b.panel(ring(0.038, 0.707 * r), black);
  b.panel(ring(0.089, 0.592 * r), steel);
  turn([0.092, 0.582 * r], [0.092, 0.457 * r], brakeDisc);
  const polar = (x, h, theta) => [x, h * r * Math.cos(theta), h * r * Math.sin(theta)];
  for (let i = 0; i < shape.spokes; i++) {
    const a = (i * TAU) / shape.spokes;
    const spoke = (bias, metal) => {
      const root = polar(0.169, 0.151, a - 0.209);
      const elbow = polar(0.152, 0.438, a - 0.082);
      const tip = polar(0.151, 0.744, a + bias - 0.053);
      const edge = polar(0.151, 0.744, a + bias + 0.057);
      b.panel(
        [root, elbow, tip, edge, polar(0.148, 0.444, a + 0.067), polar(0.164, 0.175, a + 0.119)],
        metal,
      );
      b.panel(
        [
          root,
          elbow,
          tip,
          [0.119, tip[1], tip[2]],
          polar(0.115, 0.442, a - 0.108),
          polar(0.115, 0.151, a - 0.209),
        ],
        darkMetal,
      );
    };
    spoke(shape.spokes === 8 ? 0.179 : 0.177, shape.spokes === 5 ? alloy : darkMetal);
    if (shape.spokes !== 8) spoke(-0.177, alloy);
    if (!low) {
      b.tube(
        [polar(0.165, 0.198, a), polar(0.154, 0.466, a + 0.043), polar(0.155, 0.741, a + 0.191)],
        0.006,
        alloy,
        4,
      );
      for (let h = 0; h < 3; h++) {
        const t = a + h * 0.24;
        b.panel(
          series(4, (u) => polar(0.094, 0.527 + 0.019 * Math.cos(TAU * u), t + 0.042 * Math.sin(TAU * u))),
          black,
        );
      }
    }
  }
  turn([0.134, 0.202 * r], [0.171, 0.157 * r], steel);
  b.panel(ring(0.172, 0.159 * r), darkMetal);
  b.panel(ring(0.173, 0.084 * r), caliper);
  return b.geometry();
}

function contactShadow() {
  const w = 64,
    h = 96;
  const texels = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = Math.abs((2 * i) / w - 1),
        z = Math.abs((2 * j) / h - 1);
      const value = smooth(1 - (Math.hypot(Math.max(0, x - 0.41), Math.max(0, z - 0.49)) - 0.093) * 2.38);
      texels[(j * w + i) * 4 + 3] = 235 * value;
    }
  const tex = new THREE.DataTexture(texels, w, h, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.55, 6.15),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  plane.position.y = 0.029;
  plane.rotation.x = -Math.PI / 2;
  plane.name = 'Contact';
  return plane;
}

function exhaust(shape) {
  const [dx, y] = shape.exhaust;
  const p = [],
    colors = [];
  const rings = [
    [0.1, 0, 0xffffff],
    [0.12, 0.17, 0x6cecff],
    [0.056, 0.38, 0x457cff],
    [0.025, 0.57, 0x243e9f],
    [0, 1, 0x0d0d24],
  ];
  const sample = (s, t, [r, d, color]) => {
    p.push(s * dx + Math.cos(t * TAU) * r, y + 0.697 * Math.sin(t * TAU) * r, -d);
    colors.push(...new THREE.Color(color).toArray());
  };
  for (const s of [-1, 1])
    for (let j = 1; j < rings.length; j++)
      for (let i = 0; i < 10; i++) {
        sample(s, i / 10, rings[j - 1]);
        sample(s, i / 10, rings[j]);
        sample(s, (i + 1) / 10, rings[j]);
        sample(s, (i + 1) / 10, rings[j]);
        sample(s, (i + 1) / 10, rings[j - 1]);
        sample(s, i / 10, rings[j - 1]);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const fire = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  fire.material.forceSinglePass = true;
  fire.position.z = shape.stations[0][0] - 0.092;
  fire.visible = false;
  fire.name = 'Plasma';
  return fire;
}

export function createCar(id, paintColor, low = false) {
  const shape = shapes[id];
  const root = new THREE.Group();
  root.name = 'AT-' + id;
  const tint = { value: new THREE.Color(paintColor) },
    braking = { value: 0 };
  const material = coachwork(tint, braking);
  const body = new THREE.Mesh(chassis(id, low), material);
  body.name = 'Monocoque';
  body.castShadow = body.receiveShadow = !low;
  const wheels = new THREE.InstancedMesh(rollingStock(shape, low), material, 4);
  wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wheels.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2.3);
  wheels.name = 'Wheelset';
  const shadow = contactShadow(),
    flame = exhaust(shape);
  root.add(shadow, body, wheels, flame);
  const transform = new THREE.Object3D();
  let angle = 0;
  function update(dt, speed, steer, brake, boost, time) {
    angle = (angle + (speed * dt) / shape.radius) % TAU;
    braking.value = brake ? 1 : 0;
    flame.visible = boost > 0.02;
    if (flame.visible) {
      flame.scale.z = boost * (1.12 + 0.19 * Math.sin(time * 123) + 0.12 * Math.sin(time * 85));
      flame.material.opacity = Math.min(1, boost * 3);
    }
    for (let i = 0; i < 4; i++) {
      const s = i % 2 === 0 ? 1 : -1;
      transform.position.set(s * (i < 2 ? 0.906 : 0.862), shape.radius, shape.axles[i < 2 ? 0 : 1]);
      transform.rotation.set(angle * s, (s < 0 ? Math.PI : 0) - (i < 2 ? 0 : steer * 0.27), 0, 'YXZ');
      transform.updateMatrix();
      wheels.setMatrixAt(i, transform.matrix);
    }
    wheels.instanceMatrix.needsUpdate = true;
  }
  update(0, 0, 0, false, 0, 0);
  return { root, update, setPaint: (color) => tint.value.set(color), shadow };
}
