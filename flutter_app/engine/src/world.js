import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const TAU = Math.PI * 2,
  white = 0xffffff;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const up = V(0, 1, 0);
const rgb = (hex) => new THREE.Color(hex);
const lifted = (p, y) => V(p.x, p.y + y, p.z);
const mix = (a, b, t) => a + (b - a) * t;

const palettes = [
  {
    sky: [0xff9976, 0xda527f, 0x633a99, 0x160f44],
    fog: 0xa95c97,
    haze: 0.00235,
    neon: 0x3defff,
    pulse: 0xff397c,
    rail: 0x494968,
    steel: 0x343458,
    asphalt: '#50516a',
    sun: 0xffaf84,
    fill: 0xd3ddff,
    ground: 0x9969bd,
    water: 0x261e52,
  },
  {
    sky: [0xffe6af, 0xffaf73, 0x84baca, 0x245596],
    fog: 0xf4b38c,
    haze: 0.0021,
    neon: 0x06eaff,
    pulse: 0xffbe37,
    rail: 0xa87662,
    steel: 0x4c404d,
    asphalt: '#72676a',
    sun: 0xffe3ab,
    fill: 0xc7e6ff,
    ground: 0xff9662,
    water: 0xd78156,
  },
  {
    sky: [0xffc473, 0xfd836a, 0x965f99, 0x323272],
    fog: 0xf69c89,
    haze: 0.00172,
    neon: 0x49fff3,
    pulse: 0xff7534,
    rail: 0x727289,
    steel: 0x353a4c,
    asphalt: '#5c5663',
    sun: 0xffc387,
    fill: 0xdbeaff,
    ground: 0xcb958e,
    water: 0x153f65,
  },
];

function random(seed) {
  return () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
}

function canvasMap(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d', { willReadFrequently: true }), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// A texture batch keeps hundreds of separately curved road sections in one draw.
class Strip {
  positions = [];
  uv = [];
  colors = [];
  indices = [];
  quad(a, b, c, d, color = white, repeat = 1, start = 0, end = 1) {
    const first = this.positions.length / 3;
    const tint = rgb(color);
    for (const p of [a, b, c, d]) {
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(tint.r, tint.g, tint.b);
    }
    this.uv.push(0, start, repeat, start, repeat, end, 0, end);
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    return geo;
  }
  draw(group, material, receive = false, cast = false) {
    if (!this.positions.length) return;
    material.vertexColors = true;
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.receiveShadow = receive;
    mesh.castShadow = cast;
    group.add(mesh);
    return mesh;
  }
}

class Instances {
  matrices = [];
  colors = [];
  add(center, size, rotation, color) {
    this.matrices.push(new THREE.Matrix4().compose(center, rotation, size));
    this.colors.push(rgb(color));
  }
  box(p, w, h, d, yaw, color) {
    this.add(p, V(w, h, d), new THREE.Quaternion().setFromAxisAngle(up, yaw), color);
  }
  beam(a, b, width, color, depth = width) {
    const line = V().subVectors(b, a);
    this.add(
      V().lerpVectors(a, b, 0.5),
      V(width, line.length(), depth),
      new THREE.Quaternion().setFromUnitVectors(up, line.normalize()),
      color,
    );
  }
  draw(group, material, geometry = new THREE.BoxGeometry(), cast = false) {
    if (!this.matrices.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, this.matrices.length);
    this.matrices.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, this.colors[i]);
    });
    mesh.castShadow = cast;
    group.add(mesh);
    return mesh;
  }
}

// The equirectangular map doubles as a bank of softboxes for car paint and glass.
function reflections(palette, studio) {
  const texture = canvasMap(512, 256, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    for (const [value, color] of [
      [0, 0x849de3],
      [0.28, palette.sky[2]],
      [0.44, palette.sky[1]],
      [0.49, palette.sky[0]],
      [0.51, 0x523b62],
      [0.62, 0x292636],
      [1, 0x515665],
    ]) {
      gradient.addColorStop(value, '#' + rgb(color).getHexString());
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    const rnd = random(813);
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = rnd() < 0.2 ? '#ffc496' : '#28224e';
      const height = 22 * rnd();
      ctx.fillRect(x, 134 - height, 8, height);
    }
    for (let x = 0; x < w; x += 128) {
      ctx.fillStyle = '#edfaff';
      ctx.fillRect(x, 46, 106, studio ? 19 : 11);
      ctx.fillRect(x + 16, 98, 72, 3);
      ctx.fillStyle = x % 256 ? '#50edff' : '#ff7292';
      ctx.fillRect(x + 105, 67, 4, 64);
      ctx.fillRect(x + 10, 130, 97, 3);
    }
  });
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

function atmosphere(w) {
  const { group, scene, palette: p, rnd, low, studio, id } = w;
  const sun = studio ? V(0.91, 0.208, -0.55).normalize() : V(0.129, id === 1 ? 0.36 : 0.163, 1).normalize();
  scene.fog = new THREE.FogExp2(p.fog, p.haze);
  scene.background = rgb(p.fog);
  if (!low) scene.environment = reflections(p, studio);
  scene.environmentIntensity = studio ? 1.65 : 1.24;
  const key = new THREE.DirectionalLight(p.sun, id === 1 ? 2.67 : 2.04);
  const fill = new THREE.HemisphereLight(p.fill, p.ground, studio ? 1.82 : 1.6);
  const rim = new THREE.DirectionalLight(id === 0 ? 0x78caff : 0xc6cfff, studio ? 1.55 : 0.96);
  rim.position.set(-0.8, 0.42, -0.25);
  group.add(key, key.target, fill, rim);
  key.castShadow = !low;
  const range = studio ? 6 : 36;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = studio ? 0.009 : 0.045;
  key.shadow.bias = -0.00024;
  Object.assign(key.shadow.camera, {
    left: -range,
    right: range,
    bottom: -range,
    top: range,
    near: 0.2,
    far: 190,
  });
  key.shadow.camera.updateProjectionMatrix();

  // Smooth layered, wind-stretched cloud noise. It repeats in both axes without a seam.
  const noise = canvasMap(128, 128, (ctx, width, height) => {
    const pixels = ctx.createImageData(width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255 * rnd();
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  });
  noise.colorSpace = THREE.NoColorSpace;
  const uniforms = {
    noiseMap: { value: noise },
    sun: { value: sun },
    skyColors: { value: p.sky.map(rgb) },
    waterColor: { value: rgb(p.water) },
    time: { value: 0 },
    size: { value: studio ? 0.093 : 0.061 },
  };
  const header = /* glsl */ `
    uniform vec3 sun, skyColors[4], waterColor;
    uniform sampler2D noiseMap;
    uniform float time, size;
    varying vec3 world;
  `;
  const vertexShader = /* glsl */ `
    varying vec3 world;
    void main() {
      world = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }
  `;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1050, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader,
      fragmentShader:
        header +
        /* glsl */ `
    void main() {
      vec3 dir = normalize(world - cameraPosition);
      float height = max(0.0, dir.y);
      vec3 sky = mix(skyColors[0], skyColors[1], smoothstep(-.04, .2, height));
      sky = mix(sky, skyColors[2], smoothstep(.09, .45, height));
      sky = mix(sky, skyColors[3], smoothstep(.26, .83, height));
      vec2 uv = dir.xz / (.035 + height) * vec2(.035, .09) + vec2(.0011 * time, 0.);
      float cloud = texture2D(noiseMap, uv).x * .6 +
                    texture2D(noiseMap, uv*2.6).x * .29 + texture2D(noiseMap, uv*6.1).x * .11;
      cloud = smoothstep(.49,.78,cloud) * smoothstep(.01,.15,height) * (1.-smoothstep(.23,.7,height));
      sky = mix(sky, mix(skyColors[1]*.56,skyColors[0],cloud),cloud*.54);
      float sunDist = length(dir - sun);
      sky += vec3(1.,.36,.09) * (.7*exp(-sunDist*5.)+.6*exp(-sunDist*22.));
      sky = mix(sky, vec3(1.,.97,.72), 1. - smoothstep(size-.0016,size+.0016,sunDist));
      gl_FragColor = vec4(sky, 1.);
      #include <colorspace_fragment>
    }
    `,
    }),
  );
  sky.renderOrder = -1;
  group.add(sky);
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(2650, 2650),
    id === 1
      ? new THREE.MeshLambertMaterial({ color: p.water })
      : new THREE.ShaderMaterial({
          uniforms,
          vertexShader,
          fragmentShader:
            header +
            /* glsl */ `
      void main() {
        vec3 d = normalize(world - cameraPosition);
        vec2 uv = world.xz * vec2(.035,.19);
        float wave = texture2D(noiseMap, uv + vec2(.0,.027*time)).r*.58 +
                     texture2D(noiseMap, uv.yx * .25 + vec2(.009*time,.0)).r*.42;
        float glint = dot(normalize(d.xz),normalize(sun.xz));
        float fresnel = pow(1.-abs(d.y), 7.);
        vec3 sea = mix(waterColor,skyColors[2],fresnel*.64+wave*.28);
        sea += skyColors[0] * pow(max(glint,0.),22.) * (.27+wave);
        sea += vec3(1.,.62,.32)*smoothstep(.53,.72,wave)*pow(max(glint,0.),95.);
        sea = mix(sea, skyColors[0], smoothstep(170., 810., distance(cameraPosition, world))*.75);
        gl_FragColor = vec4(sea,1.);
        #include <colorspace_fragment>
      }
      `,
        }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = studio ? -1.05 : -8;
  group.add(sea);
  w.frame = (time, center) => {
    sky.position.copy(center);
    key.target.position.copy(center);
    key.position.copy(center).add(studio ? V(32, 62, -31) : V(28, 58, 44));
    uniforms.time.value = time;
  };
  w.cleanup.push(() => {
    noise.dispose();
    key.shadow.dispose();
    scene.environment?.dispose();
    scene.environment = null;
  });
}

function asphalt(w) {
  const { rnd, palette: p, low, id } = w;
  const resolution = low ? 512 : 1024;
  const map = canvasMap(resolution, resolution, (ctx, width, height) => {
    ctx.fillStyle = p.asphalt;
    ctx.fillRect(0, 0, width, height);
    ctx.scale(width / 1024, height / 1024);
    // Four lane pairs of wheel wear, repaired seams, joins and exposed aggregate.
    for (let lane = 0; lane < 4; ++lane) {
      const x = 128 + 256 * lane;
      for (const sign of [-1, 1]) {
        const center = x + 43 * sign;
        for (let n = 0; n < 160; ++n) {
          ctx.fillStyle = 'rgba(12,11,22,.023)';
          ctx.fillRect(center + (rnd() + rnd() - 1) * 52, 0, 2 + rnd() * 8, 1024);
        }
      }
    }
    for (let k = 0; k < 28; ++k) {
      let x = rnd() * 1024,
        y = rnd() * 1024;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let n = 0; n < 12; n++) ctx.lineTo((x += (rnd() - 0.5) * 15), (y += rnd() * 15));
      ctx.strokeStyle = 'rgba(15,15,26,.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = '#cdd0cf';
    for (const x of [256, 512, 768])
      for (let y = 0; y < 1024; y += 512) {
        ctx.fillRect(x - 4, y, 8, 178);
        ctx.fillStyle = '#fffacf';
        ctx.fillRect(x - 4, y + 226, 8, 4);
      }
    for (const x of [0, 1024]) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(x ? -1 : 1, 1);
      const shade = ctx.createLinearGradient(0, 0, 122, 0);
      shade.addColorStop(0, '#12101cbd');
      shade.addColorStop(1, '#11112400');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 122, 1024);
      ctx.fillStyle = '#fff2b4';
      ctx.fillRect(28, 0, 8, 1024);
      ctx.fillRect(43, 0, 2, 1024);
      for (let y = 0; y < 1024; y += 41) {
        ctx.fillStyle = '#1b192b';
        ctx.fillRect(4, y, 15, 19);
      }
      ctx.restore();
    }
    const image = ctx.getImageData(0, 0, width, height);
    for (let i = 0; i < image.data.length; i += 4) {
      const aggregate = (rnd() + rnd() - 1) * 44;
      for (let j = 0; j < 3; j++) image.data[i + j] += aggregate;
    }
    ctx.putImageData(image, 0, 0);
  });
  const material = new THREE.MeshPhongMaterial({
    map,
    shininess: id === 0 ? 40 : 15,
    specular: id === 0 ? 0x63567a : 0x362c32,
  });
  // Use the engine's normal fog and shadow paths. Wet glints follow the view vector.
  if (id === 0)
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 roadWorld;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n roadWorld=(modelMatrix*vec4(transformed,1.)).xyz;',
        );
      shader.fragmentShader =
        'varying vec3 roadWorld;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          /* glsl */ `
        vec3 ray = normalize(roadWorld - cameraPosition);
        float x = vMapUv.x * 2. - 1.;
        float grain = texture2D(map, vMapUv).b;
        float wet = clamp(.09 + grain*2., 0., .65);
        vec3 neon = mix(vec3(.04,.44,.95),vec3(.84,.03,.34),step(0.,x));
        float reflection = pow(max(dot(ray,normalize(vec3(.13,-.14,1.))),0.),55.);
        outgoingLight += wet * (vec3(.68,.23,.15)*reflection +
           neon * pow(abs(x),5.) * (.54+.33*sin(vMapUv.y*6.283)));
        #include <opaque_fragment>
      `,
        );
    };
  return material;
}

function panel(group, left, right, height, map) {
  const face = new Strip();
  face.quad(left, right, lifted(right, height), lifted(left, height));
  face.draw(group, new THREE.MeshBasicMaterial({ map }));
}

function gate(w, s, index) {
  const { group, course, solid, lights, palette: p } = w;
  const start = index === 0,
    width = course.widthAt(s) + 0.9;
  const at = (x, y) => lifted(course.at(s, x), y);
  const yaw = course.at(s).yaw;
  // Leave room for the chase camera when the player boosts over a gate.
  const height = start ? 7.9 : index === 1 || index === 4 ? 15 : 9.3;
  const accent = start ? p.pulse : p.neon;
  for (const side of [-1, 1]) {
    solid.box(at(side * width, height * 0.5), 1.15, height + 0.35, 1.5, yaw, p.steel);
    lights.box(at(side * (width - 0.59), height * 0.5), 0.14, height + 0.3, 1.59, yaw, accent);
    solid.beam(at(side * width, height - 3.4), at(side * (width - 4.8), height), 0.75, p.steel);
    lights.beam(
      at(side * (width - 0.5), height - 3.9),
      at(side * (width - 5.2), height - 0.35),
      0.12,
      accent,
    );
  }
  solid.box(at(0, height), width * 2 + 1.1, 0.77, 1.25, yaw, p.steel);
  lights.box(at(0, height - 0.42), width * 2, 0.12, 1.35, yaw, accent);
  const map = canvasMap(1024, 128, (ctx) => {
    ctx.fillStyle = '#131126';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#' + rgb(accent).getHexString();
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 4; y++) {
        if ((x + y) % 2) continue;
        ctx.fillRect(x * 32, y * 32, 32, 32);
        ctx.fillRect(992 - x * 32, y * 32, 32, 32);
      }
    ctx.fillStyle = '#f8f8fc';
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 89px Arial,sans-serif';
    ctx.fillText(start ? 'APEX TIDE' : 'GATE   ' + String(index).padStart(2, '0'), 512, 96, 475);
  });
  const span = start ? 10 : 7;
  const base = height - (start ? 0.39 : 0.31);
  panel(
    group,
    lifted(course.at(s - 0.86, -span), base),
    lifted(course.at(s - 0.86, span), base),
    span * 0.25,
    map,
  );
  if (start) {
    const finish = new Strip();
    finish.quad(
      lifted(course.at(s - 1, -width), 0.022),
      lifted(course.at(s - 1, width), 0.022),
      lifted(course.at(s + 1, width), 0.022),
      lifted(course.at(s + 1, -width), 0.022),
      white,
      18,
      0,
      1.5,
    );
    finish.draw(
      group,
      new THREE.MeshBasicMaterial({
        map: canvasMap(64, 64, (ctx) => {
          ctx.fillStyle = '#16172c';
          ctx.fillRect(0, 0, 64, 64);
          ctx.fillStyle = '#eae7ea';
          ctx.fillRect(0, 0, 32, 32);
          ctx.fillRect(32, 32, 32, 32);
        }),
      }),
    );
  }
}

function jumps(w) {
  const { course, group, palette: p, solid, lights } = w;
  const faces = new Strip();
  const map = canvasMap(256, 512, (ctx) => {
    ctx.fillStyle = '#181829';
    ctx.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = '#444353';
      ctx.fillRect(x, 0, 3, 512);
    }
    for (let y = 0; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(12, y + 66);
      ctx.lineTo(128, y + 8);
      ctx.lineTo(244, y + 66);
      ctx.strokeStyle = '#ff7436';
      ctx.lineWidth = 40;
      ctx.stroke();
      ctx.strokeStyle = '#fff59e';
      ctx.lineWidth = 20;
      ctx.stroke();
    }
  });
  for (const ramp of course.ramps) {
    const { s, lane, length, width, height, roll } = ramp;
    const point = (n, side, edge = 0) => {
      const u = n / 8;
      const bank = roll ? 0.42 * side * u * u * (lane < 0 ? -1 : 1) : 0;
      return lifted(course.at(s + length * u, lane + width * 0.5 * side), height * u + bank + edge + 0.047);
    };
    for (let i = 0; i < 8; ++i) {
      faces.quad(point(i, -1), point(i, 1), point(i + 1, 1), point(i + 1, -1), white, 1, i / 8, (i + 1) / 8);
      for (const side of [-1, 1]) {
        lights.beam(point(i, side), point(i + 1, side), 0.19, roll ? p.pulse : p.neon);
        solid.beam(point(i, side, (-height * i) / 8), point(i, side), 0.19, p.steel);
      }
    }
    solid.beam(point(8, -1, -0.15), point(8, 1, -0.15), 0.36, p.steel);
  }
  faces.draw(group, new THREE.MeshBasicMaterial({ map }));
}

function freeway(w) {
  const { course: c, lights, solid, group, palette: p, low } = w;
  const road = new Strip(),
    rail = new Strip(),
    accent = new Strip(),
    signs = new Strip();
  const count = Math.ceil(c.length / (low ? 4 : 2.8));
  const at = (s, side, h, inside = 0) => lifted(c.at(s, side * (c.widthAt(s) - inside)), h);
  for (let n = 0; n < count; ++n) {
    const s = (c.length * n) / count,
      t = (c.length * (n + 1)) / count;
    road.quad(at(s, -1, 0), at(s, 1, 0), at(t, 1, 0), at(t, -1, 0), white, 1, s / 24, t / 24);
    for (const side of [-1, 1]) {
      const a = at(s, side, 0.87),
        b = at(t, side, 0.87);
      rail.quad(at(s, side, -0.89), at(t, side, -0.89), b, a, p.rail);
      rail.quad(a, b, at(t, side, 0.87, -0.67), at(s, side, 0.87, -0.67), p.steel);
      rail.quad(
        at(t, side, -0.89, -0.67),
        at(s, side, -0.89, -0.67),
        at(s, side, 0.87, -0.67),
        at(t, side, 0.87, -0.67),
        p.steel,
      );
      accent.quad(
        at(s, side, 0.72, 0.019),
        at(t, side, 0.72, 0.019),
        at(t, side, 0.86, 0.019),
        at(s, side, 0.86, 0.019),
        side < 0 ? p.neon : p.pulse,
      );
      if (n % 3 === 0)
        accent.quad(
          at(s, side, 0.12, 0.025),
          at(t, side, 0.12, 0.025),
          at(t, side, 0.36, 0.025),
          at(s, side, 0.36, 0.025),
          0xfef0ca,
        );
      if (c.island(s) > 0 || c.island(t) > 0) {
        const x = side * c.island(s),
          y = side * c.island(t);
        const left = c.at(s, x),
          right = c.at(t, y);
        rail.quad(left, right, lifted(right, 1.08), lifted(left, 1.08), p.steel);
        lights.beam(lifted(left, 1.14), lifted(right, 1.14), 0.21, p.pulse);
      }
    }
    if (n % 12 === 0) {
      const center = c.at(s, 0);
      const pier = center.y + 9;
      solid.box(lifted(center, -pier * 0.5 - 0.7), 7.1, pier, 2.35, center.yaw, p.steel);
      solid.box(lifted(center, -1.15), c.widthAt(s) * 1.85, 1.55, 2.5, center.yaw, p.steel);
    }
  }
  // Chevrons sit on the OUTSIDE of the bend. Yaw increases toward the driver's left.
  for (let s = 12; s < c.length; s += 13) {
    const bend = Math.sin(c.at(s + 18).yaw - c.at(s - 17).yaw);
    if (Math.abs(bend) < 0.22) continue;
    const side = Math.sign(bend);
    const a = at(s - 2.4, side, 1.03),
      b = at(s + 2.4, side, 1.03);
    signs.quad(a, b, lifted(b, 1.34), lifted(a, 1.34));
    solid.beam(lifted(a, -0.35), lifted(a, 0.48), 0.14, p.steel);
  }
  signs.draw(
    group,
    new THREE.MeshBasicMaterial({
      map: canvasMap(256, 64, (ctx) => {
        ctx.fillStyle = '#21172c';
        ctx.fillRect(0, 0, 256, 64);
        ctx.lineWidth = 15;
        ctx.strokeStyle = '#ffce41';
        for (let i = 0; i < 4; i++) {
          const x = i * 64;
          ctx.beginPath();
          ctx.moveTo(x + 12, 4);
          ctx.lineTo(x + 47, 32);
          ctx.lineTo(x + 12, 60);
          ctx.stroke();
        }
      }),
    }),
  );
  road.draw(group, asphalt(w), true);
  rail.draw(group, new THREE.MeshLambertMaterial(), false);
  accent.draw(group, new THREE.MeshBasicMaterial());
  gate(w, 0, 0);
  let gateNumber = 0;
  for (const s of c.checkpoints) if (s > 14 && s < c.length - 14) gate(w, s, ++gateNumber);
  jumps(w);
}

function windows(rnd) {
  return canvasMap(256, 512, (ctx) => {
    ctx.fillStyle = '#332957';
    ctx.fillRect(0, 0, 256, 512);
    const palette = ['#ffb894', '#69c4ec', '#c683ea', '#a4ecff', '#ff8db9'];
    for (let y = 0; y < 512; y += 16) {
      const hot = rnd() > 0.82;
      const band = palette[Math.floor(5 * rnd())];
      for (let x = 0; x < 256; x += 16) {
        ctx.fillStyle = rnd() < (hot ? 0.76 : 0.19) ? band : rnd() < 0.67 ? '#49416f' : '#191932';
        ctx.globalAlpha = 0.42 + 0.58 * rnd();
        ctx.fillRect(x + 1, y + 2, 14, 10);
        ctx.fillStyle = '#130f36';
        ctx.fillRect(x + 8, y + 2, 1, 10);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#211d40';
      ctx.fillRect(0, y + 14, 256, 2);
    }
  });
}

// Repeated glass curtain walls with variable setbacks, lit crowns, roof aerials and promenades.
function skyline(w) {
  const { group, lights, solid, course, studio, rnd, low, palette: p } = w;
  const glass = new Strip();
  const tower = (x, z, width, height, angle) => {
    const shade = [0xbeb0ff, 0xf997c7, 0x989aff, 0xb3e7ff, 0xffffff][Math.floor(rnd() * 5)];
    const accent = [p.pulse, p.neon, 0xffb55e, 0xaf5aff][Math.floor(rnd() * 4)];
    const base = studio ? -1.72 : -8.5;
    const bands = 1 + Math.floor(3 * rnd());
    const depth = width * (0.67 + 0.44 * rnd());
    let bottom = base,
      radius = width;
    for (let band = 0; band < bands; ++band) {
      const top = height * (1 - 0.21 * (bands - 1 - band));
      const corner = (n, y) => {
        const a = (n === 0 || n === 3 ? 1 : -1) * radius * 0.5;
        const b = n > 1 ? depth * 0.5 : -depth * 0.5;
        return V(
          x + Math.cos(angle) * a + Math.sin(angle) * b,
          y,
          z - Math.sin(angle) * a + Math.cos(angle) * b,
        );
      };
      for (let n = 0; n < 4; ++n) {
        const next = (n + 1) % 4;
        const color = rgb(shade).multiplyScalar(n % 2 ? 0.56 : 1.04);
        glass.quad(
          corner(n, bottom),
          corner(next, bottom),
          corner(next, top),
          corner(n, top),
          color,
          (n % 2 ? depth : radius) / 32,
          0,
          (top - bottom) / 90,
        );
        if (rnd() < 0.16 && top - bottom > 18) lights.beam(corner(n, bottom), corner(n, top), 0.31, accent);
      }
      solid.box(V(x, top, z), radius + 0.63, 0.8, depth + 0.63, angle, 0x312644);
      if (rnd() > 0.32) lights.box(V(x, top - 0.5, z), radius + 0.78, 0.48, depth + 0.78, angle, accent);
      radius *= 0.75;
      bottom = top;
    }
    if (height > 68 && rnd() > 0.36) {
      solid.box(V(x, height + 5, z), 0.64, 10, 0.64, angle, p.steel);
      lights.box(V(x, height + 10, z), 0.6, 0.9, 0.6, angle, p.pulse);
    }
    solid.box(V(x, base + 1, z), width * 1.45, 1.45, width * 1.45, angle, p.steel);
    lights.box(V(x, base + 1.92, z), width * 1.48, 0.22, width * 1.48, angle, accent);
  };
  if (studio) {
    for (let ring = 0; ring < 2; ++ring) {
      const count = ring ? 38 : 53;
      for (let j = 0; j < count; ++j) {
        const angle = (TAU * (j + rnd() * 0.42)) / count;
        const d = 145 + ring * 120 + rnd() * 22;
        const gap = Math.abs(Math.sin(angle - 2.11)) < 0.2;
        tower(
          Math.sin(angle) * d,
          Math.cos(angle) * d,
          11 + rnd() * 11,
          (gap ? 0.072 : 0.16 + rnd() * 0.41) * d,
          angle,
        );
      }
    }
  } else {
    // Keep the sun visible along the opening highway and frame it with two hotels.
    tower(49, 60, 24, 50, -0.12);
    tower(-55, 103, 28, 84, 0.28);
    for (let s = 27; s < course.length; s += low ? 55 : 39) {
      for (const side of [-1, 1]) {
        const f = s / course.length;
        if ((f > 0.045 && f < 0.185) || (f > 0.43 && f < 0.62)) continue;
        if (side === -1 && f > 0.7 && f < 0.9) continue;
        const a = course.at(s, side * (53 + rnd() * 37));
        const width = 16 + rnd() * 20;
        if (w.clear(a, width * 0.8)) tower(a.x, a.z, width, 22 + rnd() * 76, a.yaw);
      }
    }
    for (let i = 0; i < (low ? 105 : 189); ++i) {
      const x = rnd() * 1340 - 1020,
        z = rnd() * 1190 - 507,
        width = 22 + rnd() * 34;
      if (z > 0 && x > -0.05 * z && x < 0.35 * z) continue;
      if (w.clear({ x, z }, width * 0.76 + 72)) tower(x, z, width, 45 + rnd() * 144, rnd() * TAU);
    }
  }
  glass.draw(group, new THREE.MeshBasicMaterial({ map: windows(rnd) }));
}

function palms(w, spots) {
  if (!spots.length) return;
  const { group, solid, rnd, low } = w;
  const fronds = new Strip(),
    crowns = new Instances();
  const leaf = canvasMap(128, 256, (ctx) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(62, 0, 4, 256);
    for (let i = 0; i < 42; i++) {
      const y = i * 6;
      for (const side of [-1, 1]) {
        const width = Math.sin((Math.PI * y) / 256) ** 0.62 * (40 + rnd() * 24);
        ctx.beginPath();
        ctx.moveTo(64, y);
        ctx.lineTo(64 + width * side, y + 18 + rnd() * 14);
        ctx.lineTo(64 + width * 0.54 * side, y + 17);
        ctx.lineTo(64, y + 9);
        ctx.fill();
      }
    }
  });
  const count = low ? 9 : 14;
  for (let n = 0; n < count; ++n) {
    const az = n * 2.4,
      length = 2.5 + rnd() * 2;
    const rise = n % 3 ? 4 : 5.7;
    const v = (j, side) => {
      const t = j / 5;
      return V(
        Math.sin(az) * t * length + side * Math.cos(az) * 0.68,
        t * rise - 5.5 * t * t - 0.12,
        Math.cos(az) * t * length - side * Math.sin(az) * 0.68,
      );
    };
    for (let j = 0; j < 5; ++j)
      fronds.quad(
        v(j, -1),
        v(j, 1),
        v(j + 1, 1),
        v(j + 1, -1),
        n % 2 ? 0x17323b : 0x18424a,
        1,
        1 - j / 5,
        1 - (j + 1) / 5,
      );
  }
  for (const { x, y, z } of spots) {
    const scale = 0.75 + rnd() * 0.68;
    const top = V(x + rnd() * 1.9, y + scale * 10, z + rnd() * 1.85);
    const mid = V(x - 0.62, y + scale * 5, z);
    solid.beam(V(x, y - 1, z), mid, 0.49, 0x392740);
    solid.beam(mid, top, 0.37, 0x432e43);
    crowns.box(top, scale, scale, scale, rnd() * TAU, white);
  }
  crowns.draw(
    group,
    new THREE.MeshBasicMaterial({ map: leaf, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true }),
    fronds.geometry(),
    !low,
  );
}

function setup(scene, low, course = null) {
  const id = course?.id ?? 0,
    palette = palettes[id];
  const group = new THREE.Group(),
    rnd = random(1748 + id);
  scene.add(group);
  const cache = [];
  if (course)
    for (let s = 0; s < course.length; s += 8) cache.push({ ...course.at(s), radius: course.widthAt(s) + 3 });
  const w = {
    scene,
    group,
    palette,
    id,
    rnd,
    low,
    course,
    studio: !course,
    cleanup: [],
    lights: new Instances(),
    solid: new Instances(),
    clear: (a, r) => !cache.some((b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < (r + b.radius) ** 2),
  };
  atmosphere(w);
  return w;
}

function complete(w) {
  const { group, course, solid, lights, low } = w;
  lights.draw(group, new THREE.MeshBasicMaterial());
  solid.draw(group, new THREE.MeshLambertMaterial(), new THREE.BoxGeometry(), !low);
  const update = (time = 0, s = 0) => w.frame(time, course ? course.at(s + 12) : V());
  update();
  return {
    update,
    dispose() {
      w.cleanup.forEach((callback) => callback());
      group.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      group.removeFromParent();
    },
  };
}

export function buildStudio(scene, low = false) {
  const w = setup(scene, low);
  skyline(w);
  palms(w, [V(18, -1, 6), V(21, -1, 8), V(-1, -1, -20), V(2, -1, -23), V(-19, -1, -7)]);
  const platform = new THREE.CircleGeometry(6.6, 96);
  let floor;
  if (low) {
    floor = new THREE.Mesh(
      platform,
      new THREE.MeshStandardMaterial({ color: 0x423c64, metalness: 0.67, roughness: 0.29 }),
    );
    floor.receiveShadow = true;
  } else {
    // Single small planar capture. The car, horizon and city all share the wet stage reflection.
    const shader = {
      ...Reflector.ReflectorShader,
      fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      varying vec4 vUv;
      void main() {
        vec3 reflected = texture2DProj(tDiffuse,vUv).rgb;
        gl_FragColor = vec4(vec3(.011,.009,.029) + reflected * vec3(.29,.26,.33), 1.);
        #include <colorspace_fragment>
      }`,
    };
    floor = new Reflector(platform, {
      shader,
      textureWidth: 640,
      textureHeight: 320,
      multisample: 0,
      clipBias: 0.002,
    });
    w.cleanup.push(() => floor.dispose());
  }
  floor.rotation.x = -Math.PI / 2;
  w.group.add(floor);
  w.solid.box(V(0, -0.71, 0), 9.22, 1.36, 9.22, 0, 0x19142d);
  function arc(radius, width, start, length, color) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius, radius + width, 112, 1, start, length),
      new THREE.MeshBasicMaterial({ color }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.006;
    w.group.add(ring);
  }
  arc(3.57, 0.016, 0, TAU, 0x8569a2);
  arc(3.66, 0.04, 0, TAU, 0x1a152c);
  for (let n = 0; n < 4; n++) arc(3.66, 0.042, (n * TAU) / 4 + 0.05, 1.35, n % 2 ? 0xff6388 : 0x75ebff);
  arc(5.94, 0.022, 0, TAU, 0xb86d95);
  arc(6.52, 0.065, 0, TAU, 0xff997f);
  return complete(w);
}

export function buildWorld(scene, course, low = false) {
  const w = setup(scene, low, course);
  freeway(w);
  if (course.id === 0) skyline(w);
  else terrain(w);
  if (course.id !== 1) suspension(w);
  tunnel(w);
  boulevard(w);
  return complete(w);
}

// The deck follows the course rather than cutting across curved lanes. Short
// catenary segments keep the suspenders on the outside of both crash rails.
function suspension({ course: c, solid, lights, palette: p, id, low }) {
  const steel = id === 0 ? 0x474765 : 0xb54636;
  const cable = id === 0 ? 0xac80b1 : 0xcb7d62;
  const piers = id === 0 ? [89, 226] : [68, 206];
  const at = (s, x, y) => lifted(c.at(s, x), y);
  const span = piers[1] - piers[0];
  for (const s of piers) {
    const yaw = c.at(s).yaw;
    for (const side of [-1, 1]) {
      const x = side * 13.25;
      solid.box(at(s, x, 12.4), 2.8, 44, 4.5, yaw, steel);
      solid.box(at(s, x, 34.7), 3.1, 0.75, 4.9, yaw, p.steel);
      lights.box(at(s, x, 35.3), 1.6, 0.5, 1.4, yaw, p.pulse);
      for (const off of [-0.97, 0.97])
        lights.box(at(s - 2.3, x + off, 16.9), 0.17, 33, 0.16, yaw, off * side < 0 ? p.neon : p.pulse);
      solid.beam(at(s, x, 17), at(s, side * 6, 23.5), 1.65, steel, 2.6);
      lights.beam(at(s - 1.36, x, 17), at(s - 1.36, side * 6, 23.5), 0.24, p.neon);
    }
    for (const y of [24, 31]) {
      solid.box(at(s, 0, y), 27, 1.44, 3.5, yaw, steel);
      lights.box(at(s - 1.82, 0, y), 25, 0.27, 0.08, yaw, p.neon);
    }
    for (let i = 0; i < 6; i++) {
      const x = i * 4 - 12;
      solid.beam(at(s, x, i % 2 ? 24 : 31), at(s, x + 4, i % 2 ? 31 : 24), 0.78, steel);
    }
  }
  const n = low ? 16 : 24;
  for (const side of [-1, 1]) {
    const point = (i, h) => {
      const t = i / n;
      const y = t < 0 || t > 1 ? 32 - 60 * Math.max(-t, t - 1) : 6 + 26 * (2 * t - 1) ** 2;
      return at(piers[0] + span * t, side * 12.8, h ?? y);
    };
    for (let i = -n / 2; i < n * 1.5; ++i) {
      solid.beam(point(i), point(i + 1), 0.45, cable);
      lights.beam(lifted(point(i), 0.24), lifted(point(i + 1), 0.24), 0.13, p.pulse);
      solid.beam(point(i), point(i, 0.02), 0.12, cable);
      solid.beam(point(i, -0.26), point(i + 1, -0.26), 1.68, p.steel, 2.8);
      lights.beam(point(i, 1.2), point(i + 1, 1.2), 0.16, p.neon);
    }
  }
}

// Recessed panels, diagonal reinforcement, and long strips of light give the
// tunnel a regular visual rhythm even on the reduced lighting setting.
function tunnel({ course: c, group, solid, lights, palette: p, id, low }) {
  const wall = new Strip(),
    trim = new Strip();
  const start = c.length * 0.576,
    end = c.length * 0.668;
  const count = Math.ceil((end - start) / 5);
  const panels = [
    [12.3, -0.5],
    [12.3, 6.9],
    [8, 12],
    [0, 12],
  ];
  const lining = id === 1 ? 0x48373a : 0x24223c;
  const accent = id === 0 ? 0xa132ff : p.pulse;
  for (let n = 0; n <= count; ++n) {
    const s = mix(start, end, n / count),
      t = mix(start, end, (n + 1) / count);
    const edge = n === 0 || n === count;
    for (const side of [-1, 1]) {
      const a = (x, y) => lifted(c.at(s, x * side), y);
      const b = (x, y) => lifted(c.at(t, x * side), y);
      for (let j = 1; j < panels.length; ++j) {
        const u = panels[j - 1],
          v = panels[j];
        if (!edge || n === 0) wall.quad(a(...u), a(...v), b(...v), b(...u), n % 7 === 0 ? p.steel : lining);
        if (edge || n % 3 === 0) {
          solid.beam(a(...u), a(...v), edge ? 1.8 : 0.54, p.steel);
          const inset = (k) => a(k[0] * 0.97, k[1] * 0.962);
          if (edge || id === 0) lights.beam(inset(u), inset(v), 0.16, side < 0 ? p.neon : accent);
        }
      }
      if (n === count) continue;
      trim.quad(a(12, 1.91), b(12, 1.91), b(12, 2.19), a(12, 2.19), p.neon);
      trim.quad(a(12, 2.41), b(12, 2.41), b(12, 2.49), a(12, 2.49), p.pulse);
      trim.quad(a(5.7, 11.63), b(5.7, 11.63), b(6.19, 11.63), a(6.19, 11.63), n % 3 ? 0xfffff8 : p.neon);
      if (!low) {
        solid.beam(a(12.14, 3.64), b(12.14, 3.64), 0.21, p.steel);
        solid.beam(a(12.14, 3.22), b(12.14, 3.22), 0.18, p.steel);
      }
    }
  }
  wall.draw(group, new THREE.MeshLambertMaterial(), false, !low);
  trim.draw(group, new THREE.MeshBasicMaterial());
}

function boulevard({ course: c, group, solid, lights, palette: p, id, rnd, low, clear }) {
  const spots = [];
  const at = (s, x, y) => lifted(c.at(s, x), y);
  for (let s = 17; s < c.length - 8; s += low ? 41 : 29) {
    const t = s / c.length;
    if ((t > 0.56 && t < 0.67) || (id !== 1 && s > 66 && s < 262)) continue;
    for (const side of [-1, 1]) {
      const x = side * (c.widthAt(s) + 0.73),
        hue = side < 0 ? p.neon : p.pulse;
      const yaw = c.at(s).yaw;
      const foot = at(s, x, -0.74),
        shoulder = at(s, x, 7.6);
      solid.beam(foot, shoulder, 0.23, p.steel);
      solid.beam(shoulder, at(s, x - side * 1.32, 8.4), 0.24, p.steel);
      solid.box(at(s, x - side * 2.37, 8.4), 2.25, 0.24, 0.56, yaw, p.steel);
      lights.box(at(s, x - side * 2.41, 8.24), 2.2, 0.13, 0.48, yaw, 0xfff9da);
      lights.box(at(s, x, 3.05), 0.3, 2.85, 0.3, yaw, hue);
      if (id === 0 && (s < 68 || (t > 0.16 && t < 0.29) || (t > 0.709 && t < 0.755) || t > 0.854)) {
        const q = at(s + 3 + rnd() * 4, x + side * 4, -0.35);
        if (clear(q, 0.05)) {
          const stand = 3.8;
          solid.box(V(q.x, (q.y - 8) * 0.5, q.z), stand, q.y + 8, stand, yaw, p.steel);
          lights.box(q, stand + 0.1, 0.21, stand + 0.1, yaw, hue);
          spots.push(q);
        }
      }
    }
  }
  if (spots.length) palms({ group, solid, rnd, low }, spots);
  // Alternating markers separate the two bypasses.
  const fork = c.length * 0.34;
  for (let s = fork - 97; s <= fork + 97; s += 10) {
    const yaw = c.at(s).yaw;
    solid.box(at(s, 0, 2.2), 1.8, 4.4, 3, yaw, p.steel);
    lights.box(at(s, 0, 4.01), 2, 0.52, 3.15, yaw, p.pulse);
    lights.box(at(s, 0, 4.59), 2, 0.3, 3.15, yaw, p.neon);
  }
}

// The canyon's eroded sandstone terraces have near-vertical fissures; the
// coastal massif uses the same radial tessellation with a pointed ridgeline.
function terrain({ course: c, group, solid, id, rnd, low, clear }) {
  const desert = id === 1,
    ridges = new Strip(),
    shore = new Strip(),
    trees = new Instances();
  const layerColors = desert
    ? [0xb9593b, 0xe38959, 0xd9764c, 0xecac75, 0x9d432f, 0xd9784f, 0xe99e61, 0xfac991]
    : [0x433c5a, 0x466467, 0x5b6968, 0x655c6d, 0x88717a, 0xb4857f, 0xfac9b1, 0xffe5ca];
  const terraces = desert
    ? [
        [0, 1],
        [0.32, 0.76],
        [0.36, 0.66],
        [0.47, 0.62],
        [0.5, 0.53],
        [0.9, 0.49],
        [0.96, 0.51],
        [1, 0.42],
      ]
    : [
        [0, 1],
        [0.27, 0.78],
        [0.35, 0.74],
        [0.58, 0.49],
        [0.75, 0.35],
        [0.91, 0.17],
        [0.94, 0.135],
        [1, 0.015],
      ];
  function cliff(x, z, r, height, far = false) {
    const count = far || low ? 8 : 13;
    const sections = Array.from({ length: count }, (_, i) => {
      const a = ((i + rnd() * 0.4) * TAU) / count,
        radius = r * (0.77 + 0.23 * rnd());
      return { x: Math.cos(a) * radius, z: Math.sin(a) * radius, f: 0.89 + rnd() * 0.11 };
    });
    const variation = 0.69 + 0.36 * rnd(),
      tiltX = (rnd() - 0.5) * r * 0.34,
      tiltZ = (rnd() - 0.5) * r * 0.34;
    const rings = terraces.map(([y, d], j) =>
      sections.map((q) => {
        const k = d * (1 - rnd() * (desert ? 0.04 : 0.12));
        const v = (desert ? 0.85 + q.f * 0.15 : q.f) * y;
        return V(x + q.x * k + tiltX * y, -9 + height * v, z + q.z * k + tiltZ * y);
      }),
    );
    const top = V(x + tiltX, -9 + height, z + tiltZ);
    for (let j = 0; j < rings.length; j++) {
      const a = rings[j],
        b = rings[j + 1];
      const tone = rgb(layerColors[!desert && height < 100 ? Math.min(j, 3) : j]).multiplyScalar(variation);
      const bottom = (terraces[j][0] * height) / 28,
        upper = ((terraces[j + 1]?.[0] ?? 1) * height) / 28;
      for (let i = 0; i < count; i++) {
        const k = (i + 1) % count;
        ridges.quad(a[i], a[k], b?.[k] ?? top, b?.[i] ?? top, tone, 0.7, bottom, upper);
      }
    }
  }
  // Backdrop hills sit outside the racing area. The inlet is kept open at
  // sunset so the first bridge spans a clear horizon and reflects in the bay.
  for (let i = 0; i < 52; ++i) {
    const a = (i * TAU) / 52,
      x = -335 + Math.sin(a) * 850,
      z = 85 + Math.cos(a) * 865;
    if (!desert && x > -100 && z > 175) continue;
    const radius = 130 + rnd() * 100;
    if (clear({ x, z }, radius)) cliff(x, z, radius, 130 + rnd() * (desert ? 135 : 290), true);
  }
  for (let i = 0; i < (low ? 66 : 116); i++) {
    const x = -340 + (rnd() - 0.5) * 1440,
      z = 70 + (rnd() - 0.5) * 1460,
      r = 38 + rnd() * 88;
    if (!desert && (x > 0 || z < -370 || x < -830 || z > 610)) continue;
    if (clear({ x, z }, r)) cliff(x, z, r, 65 + r * (desert ? 1.04 : 1.49) * rnd(), true);
  }
  // Close hills are clipped to the highway footprint, including inside bends
  // and the two sides of the bypass.
  for (let s = 30; s < c.length; s += low ? 36 : 22) {
    const t = s / c.length;
    for (const side of [-1, 1]) {
      if (!desert && ((side < 0 && (t < 0.24 || t > 0.44)) || t < 0.08 || t > 0.86)) continue;
      if (desert && ((side < 0 && t > 0.36 && t < 0.47) || (side > 0 && t > 0.68 && t < 0.76))) continue;
      const radius = 18 + rnd() * 34;
      const p = c.at(s, side * (radius + c.widthAt(s) + 6 + rnd() * 8));
      if (clear(p, radius)) cliff(p.x, p.z, radius, p.y + 24 + (desert ? 45 : 65) * rnd());
    }
  }
  const count = Math.ceil(c.length / (low ? 11 : 7));
  const stone = desert ? 0xbf6043 : 0x515169;
  const conifer = desert ? 0x4a5754 : 0x295255;
  for (const side of [-1, 1]) {
    // Follow the road elevation to avoid seams between the shoulder and slope.
    const rim = Array.from({ length: count }, (_, i) => {
      const s = (i * c.length) / count,
        width = c.widthAt(s),
        q = c.at(s, side * (width + 5.5 + rnd() * 3.5));
      const base = c.at(s, side * (width + 11 + rnd() * 14));
      return [lifted(c.at(s, width * side), -0.59), lifted(q, -1.4 + rnd() * 1.6), V(base.x, -9, base.z)];
    });
    for (let i = 0; i < count; ++i) {
      const t = i / count;
      if (!desert && (t < 0.1 || t > 0.866 || (side < 0 && (t < 0.24 || t > 0.44)))) continue;
      const a = rim[i],
        b = rim[(i + 1) % count];
      const face = rgb(stone).multiplyScalar(0.93 + rnd() * 0.34);
      shore.quad(a[0], b[0], b[1], a[1], face);
      shore.quad(a[1], b[1], b[2], a[2], stone);
      if (!clear(a[1], 0.6) || (t > 0.57 && t < 0.68) || rnd() < (desert ? 0.66 : 0.24)) continue;
      const foot = lifted(a[1], -1.2);
      if (desert) {
        const h = 3.9 + 2 * rnd(),
          tint = 0x576748;
        solid.beam(foot, lifted(foot, h), 0.44, tint);
        for (const sign of [-1, 1]) {
          const shoulder = lifted(foot, h * (0.46 + rnd() * 0.17));
          const elbow = V(shoulder.x + sign * 0.82, shoulder.y + 0.27, shoulder.z + 0.29 * sign);
          solid.beam(shoulder, elbow, 0.31, tint);
          solid.beam(elbow, lifted(elbow, 0.65 + rnd()), 0.34, tint);
        }
      } else {
        const h = 5.3 + rnd() * 8.5;
        solid.beam(foot, lifted(foot, h * 0.48), 0.44, 0x362433);
        const shade = rgb(conifer).multiplyScalar(0.45 + 0.95 * rnd());
        for (let j = 0; j < 3; j++) {
          const r = h * (0.19 - 0.03 * j);
          trees.box(lifted(foot, h * (0.46 + j * 0.17)), r, h * 0.53, r, rnd() * TAU, shade);
        }
      }
    }
  }
  // One small tile of layered rock grain, sampled at a world-relative height.
  const grain = canvasMap(256, 256, (ctx) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 460; i++) {
      ctx.fillStyle = 'rgba(42,24,22,' + (0.025 + rnd() * 0.06) + ')';
      if (desert) ctx.fillRect(0, rnd() * 256, 256, rnd() * 2.4);
      ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 7, rnd() * 51);
    }
  });
  ridges.draw(group, new THREE.MeshLambertMaterial({ map: grain }));
  shore.draw(group, new THREE.MeshLambertMaterial(), true);
  if (!desert) trees.draw(group, new THREE.MeshLambertMaterial(), new THREE.ConeGeometry(1, 1, 7), !low);
}
