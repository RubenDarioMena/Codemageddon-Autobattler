import * as T from "three";
import { Batch, rotation, texture, type XYZ } from "./mesh";
import { paint, type Gadget } from "./setup";
import type { Pose } from "./sim";
import type { Road } from "./track";

const black = "#172131",
  metal = "#9eafbc",
  dark = "#34415a",
  cyan = "#31faff";
function wheel(color: string) {
  const a = new Batch();
  a.tube("#161922", [0, 0, -0.31], [0, 0, 0.31], 0.51);
  for (let j = 0; j < 20; j++) {
    const t = (j * Math.PI) / 10;
    a.box(
      j % 2 ? "#242531" : "#303340",
      [0.5 * Math.cos(t), 0.5 * Math.sin(t), 0],
      [0.105, 0.105, 0.65],
      0,
      t,
      0.083 * (j % 2 ? 1 : -1),
    );
  }
  for (const d of [-1, 1]) {
    a.tube(dark, [0, 0, d * 0.3], [0, 0, d * 0.331], 0.37);
    a.tube(color, [0, 0, d * 0.32], [0, 0, d * 0.35], 0.3);
    a.tube(black, [0, 0, d * 0.35], [0, 0, d * 0.36], 0.237);
    for (let i = 0; i < 3; i++)
      a.box(metal, [0, 0, d * 0.37], [0.42, 0.06, 0.035], 0, (i * Math.PI) / 3);
    a.tube("#cad5dd", [0, 0, d * 0.35], [0, 0, d * 0.42], 0.09);
  }
  return a.finish();
}
function numberPlate(i: number) {
  const map = texture(256, 128, (g) => {
    g.fillStyle = black;
    g.fillRect(0, 0, 256, 128);
    g.font = "italic 1000 116px sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#fff";
    g.fillText(["07", "14", "28", "63", "81", "99"][i], 128, 107);
  });
  const m = new T.Mesh(
    new T.PlaneGeometry(0.77, 0.366),
    new T.MeshBasicMaterial({ map }),
  );
  m.rotation.y = -Math.PI / 2;
  m.position.set(-1.585, 0.39, 0);
  return m;
}
function rig(color: string) {
  const a = new Batch();
  a.box(black, [0, -0.04, 0], [3.1, 0.32, 1.3]);
  a.box(color, [0.27, 0.16, 0], [2.64, 0.39, 1.43]);
  a.box("#172e45", [0.15, 0.55, 0], [1.38, 0.62, 1.25]);
  a.box("#2b526a", [0.65, 0.68, 0], [0.25, 0.59, 1.17], 0, 0.36);
  a.box(color, [0, 0.95, 0], [1.6, 0.13, 1.52]);
  a.box(black, [0.12, 1.02, 0], [0.57, 0.04, 1.55]);
  a.box(color, [1.33, 0.31, 0], [1, 0.14, 1.56], 0, -0.18);
  for (let j = 0; j < 6; j++)
    a.box(metal, [-0.86, 0.25 + j * 0.078, 0], [0.35, 0.034, 1.08]);
  for (const d of [-1, 1]) {
    const z = d * 0.76;
    a.tube(black, [-1.65, -0.18, z], [1.69, -0.18, z], 0.09);
    a.tube(dark, [-1.48, 0.14, z], [1.48, 0.14, z], 0.075);
    a.tube(black, [-1.48, 0.1, z], [-0.62, 0.99, z], 0.07);
    a.tube(black, [1.03, 0.13, z], [0.68, 0.99, z], 0.07);
    a.tube(metal, [0.67, 0.92, z], [-0.52, 0.09, z], 0.043);
    a.tube(metal, [-0.68, 0.91, z], [0.52, 0.09, z], 0.043);
    a.tube(color, [-0.68, 0.99, z], [0.7, 0.99, z], 0.07);
    a.box(color, [-1.43, 0.33, d * 0.56], [0.29, 0.49, 0.42]);
    a.box(black, [-1.57, 0.36, d * 0.57], [0.1, 0.29, 0.38]);
    a.box("#ff3939", [-1.63, 0.37, d * 0.57], [0.04, 0.13, 0.33]);
    a.box("#fffbd2", [1.76, 0.25, d * 0.53], [0.12, 0.16, 0.34]);
    a.box(dark, [-1.32, 0.54, d * 0.64], [0.11, 0.97, 0.09], 0, 0.19);
    a.box(color, [-1.45, 0.99, d * 1.05], [0.5, 0.28, 0.09]);
    a.tube(metal, [-1.46, 0.02, d * 0.41], [-1.87, 0.02, d * 0.41], 0.164);
    a.tube(black, [-1.86, 0.02, d * 0.41], [-1.89, 0.02, d * 0.41], 0.113);
    for (const k of [-1, 1]) {
      a.tube(
        metal,
        [k * 0.76, -0.16, d * 0.55],
        [k * 1.22, -0.14, d * 1.35],
        0.055,
      );
      a.tube(
        metal,
        [k * 1.65, -0.16, d * 0.55],
        [k * 1.22, -0.14, d * 1.35],
        0.055,
      );
      const top: XYZ = [k * 1.06, 0.59, d * 0.83],
        end: XYZ = [k * 1.23, -0.12, d * 1.26];
      a.tube(black, top, end, 0.086);
      for (let j = 0; j < 7; j++) {
        const at = (f: number) =>
          top.map((x, i) => x + (end[i] - x) * f) as XYZ;
        a.tube("#ff6726", at(j * 0.11 + 0.05), at(j * 0.11 + 0.102), 0.112);
      }
    }
  }
  a.tube(black, [-1.75, -0.15, -0.94], [-1.75, -0.15, 0.94], 0.105);
  a.tube(black, [1.75, -0.15, -0.94], [1.75, -0.15, 0.94], 0.105);
  a.box(color, [-1.44, 0.99, 0], [0.48, 0.105, 2.1], 0, 0.12);
  a.box(black, [-1.48, 1.05, 0], [0.25, 0.024, 1.35], 0, 0.12);
  a.add(
    new T.TorusGeometry(0.59, 0.066, 6, 24),
    metal,
    [0, 1.089, 0],
    [1, 1, 1],
    rotation(0, 0, Math.PI / 2),
  );
  return a.finish();
}
function device(kind: Gadget) {
  const b = new Batch();
  b.tube(black, [0, 1, 0], [0, 1.27, 0], 0.32);
  if (kind === "lazo")
    b.add(
      new T.TorusGeometry(0.31, 0.073, 8, 12),
      cyan,
      [0, 1.52, 0],
      [1, 1, 1],
      rotation(Math.PI / 2),
    );
  if (kind === "pulso")
    b.add(new T.OctahedronGeometry(0.35), "#ff3379", [0, 1.48, 0]);
  if (kind === "tinta") b.tube("#cc66ff", [0, 1.27, 0], [0, 1.58, 0], 0.32);
  if (kind === "cometa")
    b.add(new T.IcosahedronGeometry(0.37, 1), "#94ff4a", [0, 1.48, 0]);
  return b.finish();
}
export function buggy(i: number, scene: T.Scene, road: Road, kind: Gadget) {
  const color = paint[i],
    root = new T.Group(),
    body = new T.Group(),
    frame = rig(color);
  const base = frame.geometry.attributes.position.array.slice();
  body.add(frame, numberPlate(i));
  root.add(body);
  scene.add(root);
  const module = device(kind);
  module.visible = kind !== "nada";
  body.add(module);
  const wheels: T.Mesh[] = [],
    template = wheel(color);
  for (const k of [-1, 1])
    for (const d of [-1, 1]) {
      const m = template.clone();
      m.position.set(k * 1.22, -0.16, d * 1.39);
      root.add(m);
      wheels.push(m);
    }
  const flames = [-1, 1].map((d) => {
    const flame = new T.Mesh(
      new T.ConeGeometry(0.175, 1.8, 8),
      new T.MeshBasicMaterial({ color: cyan }),
    );
    flame.rotation.z = Math.PI / 2;
    flame.position.set(-2.62, 0.02, 0.41 * d);
    body.add(flame);
    return flame;
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(5.4, 4.6),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      map: texture(128, 128, (g) => {
        const grad = g.createRadialGradient(64, 64, 20, 64, 64, 64);
        grad.addColorStop(0, "#140e1cff");
        grad.addColorStop(1, "#140e1c00");
        g.fillStyle = grad;
        g.fillRect(0, 0, 128, 128);
      }),
    }),
  );
  scene.add(shadow);
  let last = 100;
  return (p: Pose, t: number) => {
    root.visible = shadow.visible = !i || !p.finished;
    root.position.set(p.x, p.y, p.z);
    root.rotation.y = p.yaw;
    body.rotation.set(p.bank, 0, p.pitch, "ZXY");
    for (const w of wheels) {
      w.rotation.z = -p.spin;
      w.position.y =
        -0.16 +
        p.compress +
        (p.air ? -0.12 : Math.sin(p.pitch) * w.position.x * 0.78);
    }
    for (const f of flames) {
      f.visible = p.boost;
      f.scale.y = 0.75 + 0.25 * Math.cos(t * 57);
    }
    module.rotation.y = t * 3;
    frame.material.emissive.set(
      p.flash > 0.03 ? "#e04a10" : p.repair ? "#00a282" : "#000000",
    );
    if (p.life !== last) {
      last = p.life;
      const pos = frame.geometry.attributes.position,
        damage = (100 - p.life) / 100;
      for (let j = 0; j < pos.count; j++) {
        const x = base[3 * j],
          y = base[3 * j + 1],
          z = base[3 * j + 2],
          dent = damage * Math.max(0, Math.abs(x) - 0.88);
        pos.setXYZ(
          j,
          x - dent * Math.sign(x) * 0.37,
          y + dent * 0.17 * Math.sin(z * 8 + x * 6),
          z + dent * Math.cos(x * 9 + y * 3) * 0.13,
        );
      }
      pos.needsUpdate = true;
    }
    const h = road.height(p.s, p.d),
      a = road.at(p.s);
    shadow.position.set(p.x, h + 0.055, p.z);
    shadow.quaternion.copy(
      rotation(
        -Math.atan2(a.v, a.u),
        Math.atan(
          (road.height(p.s + 1, p.d) - road.height(p.s - 1, p.d)) * 0.5,
        ),
        -Math.PI / 2,
      ),
    );
    shadow.material.opacity = 0.68 / Math.max(1, p.y - h);
  };
}
