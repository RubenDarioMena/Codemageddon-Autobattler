import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Weapon } from "./damage";

const V = T.Vector3;
type Point = [number, number, number];
type Parent = T.Object3D;
function add<P extends Parent>(parent: Parent, obj: P, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
const group = (p: Parent, ...at: Point) => add(p, new T.Group(), ...at);
const enamel = (color: string, metalness = 0.12) =>
  new T.MeshStandardMaterial({ color, metalness, roughness: 0.38 });
const glow = (color: string) => new T.MeshBasicMaterial({ color });
const box = (p: Parent, m: T.Material, size: Point, at: Point, r = 0.008) =>
  add(p, new T.Mesh(new RoundedBoxGeometry(...size, 2, r), m), ...at);
const oval = (p: Parent, m: T.Material, size: Point, at: Point) => {
  const o = add(p, new T.Mesh(new T.SphereGeometry(1, 18, 12), m), ...at);
  o.scale.set(...size);
  return o;
};
function drum(p: Parent, m: T.Material, r: number, h: number, z: number) {
  const o = add(p, new T.Mesh(new T.CylinderGeometry(r, r, h, 16), m), 0, 0, z);
  o.rotation.x = Math.PI / 2;
  return o;
}
function ring(p: Parent, m: T.Material, r: number, w: number, at: Point) {
  return add(p, new T.Mesh(new T.TorusGeometry(r, w, 8, 32), m), ...at);
}

export const palette = { bullet: "#ffab36", laser: "#ff315a", acid: "#9bf733" };

export function makeAvatar(scene: T.Scene) {
  const root = group(scene, 0, 0, 0),
    rig = group(root, 0, 1.62, 0),
    gun = group(rig, 0.235, -0.225, -0.52);
  const ink = enamel("#111827"),
    steel = enamel("#455473", 0.65),
    porcelain = enamel("#e1effa"),
    white = enamel("#ffffff", 0);
  const red = enamel("#e61824"),
    sole = enamel("#f3f4ff"),
    cyan = glow("#00cfff"),
    ice = glow("#b5ffff");
  const signal = glow(palette.bullet),
    gold = enamel("#ffa11a"),
    blue = enamel("#1555cb", 0.54);
  const muzzle = group(gun, 0, 0, -0.553);
  const flash = oval(muzzle, signal, [0.077, 0.077, 0.15], [0, 0, -0.074]);

  // Receiver, rails, ceramic panels and three interchangeable barrel assemblies.
  box(gun, ink, [0.173, 0.177, 0.53], [0, 0, -0.015], 0.031);
  box(gun, steel, [0.16, 0.03, 0.43], [0, 0.092, -0.018]);
  box(gun, ink, [0.1, 0.036, 0.32], [0, 0.113, 0.012]);
  box(gun, signal, [0.012, 0.006, 0.295], [0, 0.132, 0.011]);
  for (const z of [-0.162, 0.158]) {
    box(gun, ink, [0.092, 0.059, 0.033], [0, 0.133, z]);
    box(gun, signal, [0.046, 0.009, 0.004], [0, 0.146, z + 0.017]);
  }
  for (const side of [-1, 1]) {
    box(
      gun,
      porcelain,
      [0.04, 0.15, 0.29],
      [side * 0.081, 0.006, 0.069],
      0.018,
    );
    box(gun, blue, [0.041, 0.15, 0.034], [side * 0.082, 0.006, 0.124]);
    box(gun, ink, [0.013, 0.065, 0.139], [side * 0.102, 0.019, 0.005]);
    for (let k = 0; k < 5; k++)
      box(
        gun,
        signal,
        [0.012, 0.041, 0.012],
        [side * 0.104, 0.019, -0.042 + 0.024 * k],
      ).rotation.x = -0.3;
    for (const z of [-0.24, -0.207, -0.174, -0.141])
      box(gun, steel, [0.023, 0.136, 0.019], [side * 0.087, 0, z]);
  }
  drum(gun, ink, 0.08, 0.245, -0.397);
  drum(gun, signal, 0.082, 0.156, -0.392);
  const tips = {
    bullet: group(gun, 0, 0, 0),
    laser: group(gun, 0, 0, 0),
    acid: group(gun, 0, 0, 0),
  };
  for (let i = 0; i < 6; i++)
    drum(tips.bullet, steel, 0.092, 0.023, -0.32 - i * 0.029);
  for (const s of [-1, 1]) {
    box(tips.laser, porcelain, [0.043, 0.125, 0.273], [s * 0.097, 0, -0.421]);
    box(tips.laser, signal, [0.025, 0.01, 0.198], [s * 0.097, 0.064, -0.425]);
    oval(tips.acid, signal, [0.064, 0.067, 0.117], [s * 0.075, 0, -0.382]);
    box(tips.acid, ink, [0.16, 0.15, 0.024], [s * 0.068, 0, -0.389]);
  }
  drum(gun, ink, 0.101, 0.069, -0.505);
  drum(gun, signal, 0.102, 0.009, -0.504);
  drum(gun, steel, 0.08, 0.031, -0.545);
  drum(gun, ink, 0.065, 0.033, -0.548);
  drum(gun, signal, 0.035, 0.034, -0.55);
  ring(gun, signal, 0.052, 0.004, [0, 0, -0.567]);
  for (const z of [-0.21, 0.108])
    box(gun, ink, [0.079, 0.179, 0.078], [0, -0.144, z], 0.018).rotation.x =
      -0.18;
  box(gun, steel, [0.145, 0.145, 0.073], [0, 0, 0.247], 0.02);
  box(gun, ink, [0.127, 0.124, 0.018], [0, 0, 0.283]);
  ring(gun, signal, 0.033, 0.005, [0, 0, 0.294]);
  const anchors: T.Object3D[] = [];
  // Offset, overlapping fingers curl from the palm around each grip.
  function glove(side: number, z: number) {
    const hand = group(gun, 0.045 * side, -0.129, z);
    hand.rotation.z = side * 0.26;
    oval(hand, white, [0.077, 0.098, 0.085], [side * 0.034, -0.002, 0]);
    for (let k = 0; k < 4; k++) {
      const y = 0.06 - k * 0.039;
      oval(
        hand,
        white,
        [0.068 - 0.004 * k, 0.026, 0.034],
        [-side * 0.032, y, -0.044],
      ).rotation.z = -side * 0.08;
      oval(hand, white, [0.029, 0.025, 0.043], [-side * 0.079, y, -0.014]);
    }
    oval(
      hand,
      white,
      [0.048, 0.074, 0.045],
      [-side * 0.03, 0.035, 0.05],
    ).rotation.z = -side * 0.75;
    for (const k of [-1, 0, 1]) {
      oval(
        hand,
        ink,
        [0.005, 0.034, 0.005],
        [side * (0.111 - Math.abs(k) * 0.004), 0.021, k * 0.021],
      ).rotation.x = 0.16 * k;
    }
    const cuff = group(hand, side * 0.075, -0.095, 0.027);
    cuff.rotation.z = side * 0.36;
    for (const [y, r, m] of [
      [0, 0.076, white],
      [-0.024, 0.073, white],
      [-0.044, 0.068, blue],
      [-0.05, 0.066, cyan],
    ] as const)
      ring(cuff, m, r, 0.018, [0, y, 0]).rotation.x = Math.PI / 2;
    anchors.push(group(cuff, 0, -0.051, 0));
  }
  glove(-1, -0.205);
  glove(1, 0.118);
  const shadow = new T.MeshBasicMaterial({
    color: "#152341",
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const shadows = [-1, 1].map((side) => {
    const disk = add(
      root,
      new T.Mesh(new T.CircleGeometry(0.254, 24), shadow),
      side * 0.218,
      0.009,
      side * 0.075 - 0.057,
    );
    disk.rotation.set(-Math.PI / 2, 0, -side * 0.22);
    disk.scale.x = 0.56;
    return disk;
  });
  const shoes = [-1, 1].map((side) => {
    const shoe = group(root, side * 0.218, 0.078, side * 0.075);
    shoe.scale.setScalar(1.17);
    shoe.rotation.y = -side * 0.22;
    box(shoe, ink, [0.215, 0.052, 0.432], [0, -0.044, -0.057], 0.032);
    box(shoe, sole, [0.222, 0.067, 0.444], [0, -0.012, -0.057], 0.032);
    box(shoe, red, [0.217, 0.106, 0.432], [0, 0.037, -0.056], 0.049);
    oval(shoe, white, [0.096, 0.05, 0.114], [0, 0.074, -0.159]);
    box(shoe, red, [0.193, 0.202, 0.21], [0, 0.118, 0.041], 0.055);
    box(shoe, ink, [0.133, 0.094, 0.235], [0, 0.145, -0.06], 0.032).rotation.x =
      -0.6;
    for (const s of [-1, 1]) {
      box(shoe, white, [0.019, 0.111, 0.16], [s * 0.092, 0.1, 0.018], 0.009);
      for (let i = 0; i < 2; i++)
        box(
          shoe,
          i ? gold : red,
          [0.018, 0.117, 0.031],
          [s * 0.096, 0.091, -0.074 + i * 0.04],
        ).rotation.x = 0.35;
    }
    for (let i = 0; i < 5; i++)
      box(
        shoe,
        steel,
        [0.134, 0.016, 0.018],
        [0, 0.137 + i * 0.018, -0.154 + i * 0.026],
      ).rotation.y = i % 2 ? 0.13 : -0.13;
    ring(shoe, ink, 0.076, 0.021, [0, 0.218, 0.051]).rotation.x = Math.PI / 2;
    ring(shoe, cyan, 0.069, 0.009, [0, 0.224, 0.051]).rotation.x = Math.PI / 2;
    anchors.push(group(shoe, 0, 0.207, 0.051));
    return shoe;
  });
  // Split dark crystal plates reveal the luminous core in the seams.
  const texture = document.createElement("canvas");
  texture.width = texture.height = 128;
  const ctx = texture.getContext("2d")!,
    fade = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  fade.addColorStop(0, "#edffff");
  fade.addColorStop(0.13, "#39ecffcc");
  fade.addColorStop(0.46, "#008cff55");
  fade.addColorStop(1, "#006dff00");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(texture);
  function halo(p: Parent, size: number, y: number) {
    const o = add(
      p,
      new T.Sprite(
        new T.SpriteMaterial({ map, transparent: true, depthWrite: false }),
      ),
      0,
      y,
      0,
    );
    o.scale.set(size, size, 1);
    return o;
  }
  const gem = group(rig, -0.145, -0.255, -0.53);
  const aura = halo(gem, 0.51, 0);
  halo(gem, 0.081, 0.108);
  halo(gem, 0.081, -0.18);
  for (const anchor of anchors) halo(anchor, 0.158, 0);
  const core = add(gem, new T.Mesh(new T.OctahedronGeometry(0.071), cyan));
  core.scale.y = 1.47;
  const obsidian = enamel("#10286a", 0.58);
  for (const dir of [-1, 1]) {
    const cap = add(
      gem,
      new T.Mesh(
        new T.CylinderGeometry(
          dir === 1 ? 0 : 0.099,
          dir === 1 ? 0.099 : 0,
          dir === 1 ? 0.1 : 0.172,
          4,
        ),
        obsidian,
      ),
      0,
      dir === 1 ? 0.057 : -0.093,
    );
    cap.rotation.y = Math.PI / 4;
    for (let i = 0; i < 4; i++) {
      const edge = group(gem, 0, 0, 0);
      edge.rotation.y = ((i + 0.5) * Math.PI) / 2;
      box(
        edge,
        blue,
        [0.008, dir === 1 ? 0.141 : 0.197, 0.008],
        [0, dir === 1 ? 0.057 : -0.093, 0.049],
      ).rotation.x = dir === 1 ? -0.78 : 0.52;
      box(
        edge,
        ice,
        [0.002, dir === 1 ? 0.14 : 0.195, 0.002],
        [0, dir === 1 ? 0.057 : -0.093, 0.055],
      ).rotation.x = dir === 1 ? -0.78 : 0.52;
    }
    for (let i = 0; i < 4; i++) {
      const face = group(gem, 0, 0, 0);
      face.rotation.y = (i * Math.PI) / 2;
      const stripe = box(
        face,
        cyan,
        [0.006, dir === 1 ? 0.12 : 0.18, 0.006],
        [0, dir === 1 ? 0.055 : -0.092, 0.037],
      );
      stripe.rotation.x = dir === 1 ? -0.61 : 0.385;
      ring(face, blue, 0.024, 0.004, [0, -0.028, 0.062]).rotation.x = 0.385;
      ring(face, cyan, 0.022, 0.0018, [0, -0.028, 0.066]).rotation.x = 0.385;
      const rune = add(
        face,
        new T.Mesh(new T.OctahedronGeometry(0.018), ice),
        0,
        -0.022,
        0.068,
      );
      rune.scale.y = 1.85;
    }
  }
  ring(gem, cyan, 0.106, 0.002, [0, 0, 0]).rotation.x = 1.39;
  const flows = anchors.map(() => {
    const beam = add(
      root,
      new T.Mesh(new T.CylinderGeometry(0.0026, 0.0045, 1, 6), cyan),
    );
    const sparks = Array.from({ length: 5 }, () =>
      add(root, new T.Mesh(new T.OctahedronGeometry(0.01), ice)),
    );
    return { beam, sparks };
  });
  const up = new V(0, 1, 0),
    a = new V(),
    b = new V(),
    dir = new V();
  function pose(
    t: number,
    walk: number,
    kick: number,
    weapon: Weapon,
    aim: boolean,
    pitch: number,
    aspect: number,
    inspect: boolean,
  ) {
    aura.material.opacity = 0.63 + 0.22 * Math.sin(t * 5);
    const bob = Math.sin(t * 11) * walk;
    rig.rotation.x = pitch;
    const thin = !inspect && aspect < 1;
    gun.scale.setScalar(inspect ? 1 : thin ? 0.56 : 0.718);
    gun.position.set(
      inspect ? 0.32 : aim ? 0.122 : thin ? 0.135 : 0.245,
      (inspect ? -0.34 : aim ? -0.155 : thin ? -0.229 : -0.162) +
        0.01 * bob +
        0.003 * Math.sin(t * 3),
      -0.676 + kick * 0.048,
    );
    // A 1.516 m tall crystal is the floating torso. In first person it
    // stays the same size and moves left and away from the sight line.
    const depth = aim ? 4.7 : thin ? 3.85 : 2.85;
    const halfWidth =
      depth * Math.tan(((aim ? 40 : thin ? 75 : 61) * Math.PI) / 360) * aspect;
    gem.position.x = inspect ? 0 : -Math.min(halfWidth * 0.68, depth * 0.62);
    gem.position.z = inspect ? 0.04 : -depth;
    gem.scale.set(4.32, 5.3, 4.32);
    gun.rotation.set(
      inspect ? -0.16 : 0.085 * kick,
      inspect ? 0.39 : aim ? 0.127 : thin ? 0.18 : 0.32,
      0.014 * bob,
    );
    gem.position.y =
      (inspect ? -0.285 : aim ? -0.73 : thin ? -0.91 : -0.56) +
      0.009 * Math.sin(t * 2.2);
    gem.rotation.y = t * 0.54;
    signal.color.set(palette[weapon]);
    flash.visible = kick > 0.58 && weapon !== "acid";
    for (const [k, o] of Object.entries(tips)) o.visible = k === weapon;
    shoes.forEach((s, i) => {
      const sign = i ? 1 : -1;
      s.position.y = 0.092 + Math.max(0, sign * bob) * 0.12;
      s.position.z = sign * (0.075 + Math.cos(t * 11) * walk * 0.17);
      shadows[i].position.set(
        s.position.x,
        0.012 - root.position.y,
        s.position.z - 0.057,
      );
      shadow.opacity = 0.23 / (1 + 2 * root.position.y);
    });
    root.updateWorldMatrix(true, true);

    flows.forEach(({ beam, sparks }, i) => {
      root.worldToLocal(gem.localToWorld(a.set(0, i < 2 ? -0.024 : -0.155, 0)));
      root.worldToLocal(anchors[i].getWorldPosition(b));
      dir.subVectors(b, a);
      beam.position.lerpVectors(a, b, 0.5);
      beam.scale.y = dir.length();
      beam.quaternion.setFromUnitVectors(up, dir.normalize());
      sparks.forEach((o, j) => {
        const f = (t * (i < 2 ? 1.18 : 0.69) + j * 0.2) % 1;
        o.position.lerpVectors(a, b, f);
        o.scale.setScalar(1 + 0.86 * Math.sin(Math.PI * f));
        o.position.x += 0.01 * Math.sin(f * 12 + t * 6);
      });
    });
  }
  return { root, rig, muzzle, pose };
}
