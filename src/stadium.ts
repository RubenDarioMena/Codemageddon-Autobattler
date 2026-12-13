import * as T from "three";
import type { Frame } from "./duel";

const colors = ["#02ffed", "#ff5229"];
function haloMap() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!,
    a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, v] of [
    [0, 1],
    [0.15, 0.63],
    [0.36, 0.22],
    [0.65, 0.064],
    [1, 0],
  ])
    a.addColorStop(t, "rgba(255,255,255," + v + ")");
  g.fillStyle = a;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
export function stadium(deck: T.Group, roots: T.Group[]) {
  const map = haloMap();
  function glow(group: T.Group, c: string, size: number) {
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color: c,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    m.scale.setScalar(size);
    group.add(m);
    return m;
  }
  const bleachers = new T.Group();
  deck.add(bleachers);
  // Segmented light boards. One instanced mesh for the whole grandstand.
  const bulbs = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    3000,
  );
  const model = new T.Object3D();
  let count = 0;
  function led(
    a: number,
    r: number,
    y: number,
    w: number,
    h: number,
    c: string,
  ) {
    model.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    model.rotation.y = -a;
    model.scale.set(0.055, h, w);
    model.updateMatrix();
    bulbs.setMatrixAt(count, model.matrix);
    bulbs.setColorAt(count++, new T.Color(c));
  }
  for (let j = 0; j < 176; j++) {
    const a = (Math.PI * j) / 88,
      team = Math.cos(a) < 0 ? 0 : 1,
      c = colors[team];
    for (let k = 0; k < 10; k++) {
      const hot = Math.cos(j * 79 + k * 233) > 0.71;
      led(
        a,
        8 + k * 0.35,
        -0.35 + k * 0.248,
        0.2,
        0.107,
        hot ? (k % 2 ? c : "#f6da9f") : k % 2 ? "#242844" : "#172637",
      );
    }
    if (j % 2 === 0) led(a, 7.2, -0.42, 0.456, 0.08, c);
    if (j % 11 === 0) {
      for (let h = 0; h < 4; h++)
        led(a, 11, 2.65 + h * 0.145, 0.78, 0.11, "#fff7ed");
      const lamp = glow(bleachers, c, 4);
      lamp.position.set(Math.cos(a) * 10.8, 2.9, Math.sin(a) * 10.8);
    }
  }
  bulbs.count = count;
  bleachers.add(bulbs);
  const ring = (rad: number, tube: number, color: string) => {
    const rim = new T.Mesh(
      new T.TorusGeometry(rad, tube, 6, 180),
      new T.MeshBasicMaterial({ color }),
    );
    rim.rotation.x = Math.PI / 2;
    deck.add(rim);
    return rim;
  };
  for (const [i, c] of colors.entries()) {
    const band = new T.Mesh(
      new T.TorusGeometry(4.804, 0.021, 6, 120, Math.PI - 0.045),
      new T.MeshBasicMaterial({ color: c }),
    );
    band.rotation.x = Math.PI / 2;
    band.rotation.z = Math.PI * (i + 0.5) + 0.023;
    band.position.y = -0.155;
    deck.add(band);
  }
  const pulse = ring(1, 0.015, "#fff2a0");
  const burst = glow(deck, "#ff9733", 4);
  const jets = roots.map((body, i) => {
    return [-1, 1].map((s) => {
      const light = glow(body, colors[i], 0.85);
      light.position.set(-0.83, 0.09, s * 0.321);
      const eye = glow(body, colors[i], 0.39);
      eye.position.set(0.585, 0.464 + i * 0.065, s * 0.178);
      const plume = new T.Mesh(
        new T.ConeGeometry(0.093, 1, 7),
        new T.MeshBasicMaterial({
          color: colors[i],
          transparent: true,
          opacity: 0.69,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      plume.rotation.z = Math.PI / 2;
      body.add(plume);
      const streak = new T.Mesh(
        new T.ConeGeometry(0.04, 1, 7),
        new T.MeshBasicMaterial({ color: 0xffffff }),
      );
      streak.rotation.z = Math.PI / 2;
      body.add(streak);
      return { light, eye, plume, streak, s };
    });
  });
  return (
    f: Frame,
    scan: boolean,
    cinema: boolean,
    impact?: { age: number; f: Frame },
  ) => {
    bleachers.visible = cinema;
    pulse.visible = burst.visible = !!impact;
    if (impact) {
      const [a, b] = impact.f.bots,
        t = impact.age;
      burst.position.copy(a.p).lerp(b.p, 0.5);
      burst.position.y += 0.45;
      burst.material.opacity = Math.max(0, 1 - t * 4);
      pulse.position.copy(burst.position);
      pulse.position.y = 0.035;
      pulse.scale.setScalar(0.24 + 4.1 * t);
      pulse.material.transparent = true;
      pulse.material.opacity = Math.max(0, 1 - 2.8 * t);
    }
    jets.forEach((pair, i) => {
      const b = f.bots[i];
      for (const { eye, light, plume, streak, s } of pair) {
        const flame = b.drive > 0 && b.tiempo > 0 && b.p.y > 0.23;
        eye.visible = !scan;
        light.visible = !scan;
        light.material.opacity = flame ? 0.95 : 0.28;
        for (const m of [plume, streak]) {
          m.visible = !scan && flame;
          const len =
            (0.21 + b.velocidad * 0.15 + 0.08 * Math.sin(b.tiempo * 91 + s)) *
            (m === plume ? 1 : 0.71);
          m.scale.y = len;
          m.position.set(-0.773 - len / 2, 0.089, s * 0.321);
        }
      }
    });
  };
}
