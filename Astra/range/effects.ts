import * as T from "three";
import { palette } from "./avatar";
import type { Weapon } from "./damage";

type V = T.Vector3;
export function effects(scene: T.Scene) {
  const group = new T.Group();
  scene.add(group);
  const tube = new T.CylinderGeometry(1, 1, 1, 8),
    ball = new T.SphereGeometry(1, 8, 6);
  const up = new T.Vector3(0, 1, 0);
  const pool = Array.from({ length: 120 }, () => {
    const mesh = new T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>(
      ball,
      new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    group.add(mesh);
    mesh.visible = false;
    return {
      mesh,
      life: 0,
      duration: 0,
      velocity: new T.Vector3(),
      gravity: 0,
    };
  });
  let next = 0;
  function spawn(pos: V, color: string, r: number, life: number) {
    const fx = pool[next++ % pool.length];
    fx.life = fx.duration = life;
    fx.gravity = 0;
    fx.velocity.set(0, 0, 0);
    const m = fx.mesh;
    m.visible = true;
    m.geometry = ball;
    m.material.color.set(color);
    m.material.opacity = 1;
    m.position.copy(pos);
    m.quaternion.identity();
    m.scale.setScalar(r);
    return fx;
  }
  function line(from: V, to: V, w: Weapon) {
    const dir = to.clone().sub(from),
      laser = w === "laser";
    const m = spawn(from, palette[w], 1, laser ? 0.108 : 0.065).mesh;
    m.geometry = tube;
    m.position.lerp(to, 0.5);
    const size = laser ? 0.022 : 0.009;
    m.scale.set(size, dir.length(), size);
    m.quaternion.setFromUnitVectors(up, dir.normalize());
  }
  function splash(p: V, w: Weapon) {
    spawn(p, palette[w], w === "acid" ? 0.21 : 0.106, 0.15);
    for (let i = 0; i < 11; i++) {
      const fx = spawn(
        p,
        i % 4 ? palette[w] : "#fffbd2",
        w === "acid" ? 0.055 : 0.023,
        0.22 + Math.random() * 0.24,
      );
      fx.velocity
        .set(Math.random() - 0.5, Math.random() * 0.77, Math.random() - 0.5)
        .multiplyScalar(5);
      fx.gravity = 10;
    }
  }

  // Store contact marks in body space so heat and acid stay on moving targets.
  type Target = {
    id: number;
    sensors: { x: number; z: number; rumbo: number };
  };
  const marks: { id: number; local: V; w: Weapon; life: number }[] = [];
  function mark({ id, sensors: s }: Target, p: V, w: Weapon) {
    const local = p
      .clone()
      .sub(new T.Vector3(s.x, 0, s.z))
      .applyAxisAngle(up, -s.rumbo);
    marks.push({
      id,
      local,
      w,
      life: w === "acid" ? 3 : w === "laser" ? 1.1 : 4,
    });
    if (marks.length > 24) marks.shift();
  }
  function update(dt: number, units: Target[]) {
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      m.life -= dt;
      const unit = units.find((u) => u.id === m.id);
      if (!unit || m.life <= 0) {
        marks.splice(i, 1);
        continue;
      }
      const s = unit.sensors;
      const at = m.local
        .clone()
        .applyAxisAngle(up, s.rumbo)
        .add(new T.Vector3(s.x, 0, s.z));
      const r = m.w === "acid" ? 0.117 : m.w === "laser" ? 0.063 : 0.043;
      const color = m.w === "bullet" ? "#170e15" : palette[m.w];
      spawn(at, color, r * Math.min(1, 4 * m.life), dt + 0.018);
      if (m.w !== "bullet" && Math.random() < dt * 10) {
        const f = spawn(at, color, r * 0.6, 0.44);
        f.velocity.set(Math.random() - 0.5, 0.66, Math.random() - 0.5);
      }
    }

    for (const f of pool) {
      if (f.life <= 0) continue;
      f.life -= dt;
      f.mesh.visible = f.life > 0;
      f.mesh.material.opacity = Math.min(1, (2 * f.life) / f.duration);
      f.velocity.y -= f.gravity * dt;
      f.mesh.position.addScaledVector(f.velocity, dt);
    }
  }
  return {
    line,
    splash,
    spawn,
    update,
    mark,
    clear: () => {
      marks.length = 0;
      for (const f of pool) {
        f.mesh.visible = false;
        f.life = 0;
      }
    },
  };
}
