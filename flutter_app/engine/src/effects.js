import * as T from 'three';
export function effects(scene, r, low) {
  const ring = new T.TorusGeometry(0.83, 0.1, 5, 20);
  const charge = new T.OctahedronGeometry(0.55);
  const glow = new T.MeshBasicMaterial({ color: 0x38efff });
  const core = new T.MeshBasicMaterial({ color: 0xe6ffff });
  const pickups = r.pickups.map((p) => {
    const q = new T.Group(),
      pos = r.course.at(p.s, p.lane);
    q.position.set(pos.x, pos.y + 1.45, pos.z);
    q.rotation.y = pos.yaw;
    q.add(new T.Mesh(ring, glow), new T.Mesh(charge, core));
    scene.add(q);
    return q;
  });
  // A fixed number of reusable particles. One instanced draw for dust, sparks and exhaust.
  const n = low ? 55 : 150,
    particles = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }),
      n,
    );
  particles.frustumCulled = false;
  particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(particles);
  const pool = Array.from({ length: n }, () => ({ life: 0, o: new T.Object3D(), v: new T.Vector3() }));
  let next = 0;
  const color = new T.Color();
  function spawn(kind, c, side) {
    const i = next++ % n,
      { o, v } = pool[i],
      pos = r.course.at(c.s - 1.9, c.lane + side * 0.8);
    const spark = kind === 1,
      trail = kind === 2;
    o.position.set(pos.x, pos.y + c.y + (trail ? 0.46 : 0.18), pos.z);
    o.rotation.set(0, pos.yaw, 0);
    v.set((Math.random() - 0.5) * 4, Math.random() * (spark ? 7 : 1.6), Math.random() * 3);
    Object.assign(pool[i], { life: trail ? 0.15 : 0.42, kind });
    particles.setColorAt(
      i,
      color.setHex(
        spark
          ? 0xffbb4a
          : trail
            ? c.perfect
              ? 0xff6eb7
              : 0x57faff
            : r.cfg.track === 1
              ? 0xe4a16e
              : 0xc6c6d5,
      ),
    );
  }
  return (dt, time, hit) => {
    pickups.forEach((q, i) => {
      q.visible = r.pickups[i].active;
      q.children[1].rotation.y = time * 3;
      q.children[1].position.y = Math.sin(time * 3 + i) * 0.16;
    });
    const c = r.player;
    if (hit) for (let j = 0; j < 14; j++) spawn(1, c, hit);
    for (const side of [-1, 1]) {
      if (c.boost > 0.12) spawn(2, c, side);
      if (c.drifting || c.land > 0.23 || (!c.air && Math.abs(c.lane) > 9 && c.v > 10)) spawn(0, c, side);
    }
    for (let i = 0; i < n; i++) {
      const p = pool[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.o.scale.setScalar(0);
      } else {
        p.o.position.addScaledVector(p.v, dt);
        if (p.kind === 2) p.o.scale.set(0.09, 0.09, 8 * p.life);
        else if (p.kind === 1) p.o.scale.set(0.04, 0.04, 0.26);
        else p.o.scale.setScalar(0.42 - p.life * 0.9);
      }
      p.o.updateMatrix();
      particles.setMatrixAt(i, p.o.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
  };
}
