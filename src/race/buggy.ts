import * as T from "three";
import { rotation, texture, type XYZ } from "./mesh";
import { accent, decals, livery } from "./buggyPaint";
import {
  Parts,
  wheels,
  sides,
  ink,
  black,
  graphite,
  steel,
  alloy,
} from "./buggyParts";
import { paint, type Gadget } from "./setup";
import type { Pose } from "./sim";
import type { Road } from "./track";

const axle = 1.21,
  track = 1.37,
  hub = -0.126;
const white = "#ffffff",
  hot = "#ff321e";
const profiles = [
  // shoulder height, rear and front folds, half width, nose height, tail height
  [0.79, -0.55, 0.52, 0.74, 0.16, 0.18],
  [0.72, -0.66, 0.36, 0.7, 0.09, 0.24],
  [0.76, -0.45, 0.6, 0.78, 0.21, 0.13],
  [0.85, -0.51, 0.39, 0.72, 0.14, 0.14],
  [0.7, -0.68, 0.56, 0.77, 0.2, 0.22],
  [0.82, -0.39, 0.53, 0.7, 0.14, 0.27],
];

function chassis(i: number, dirt: boolean) {
  const frame = new Parts(),
    panels = new Parts();
  const color = paint[i],
    trim = accent[i];
  const [h, rear, front, width, nose, tail] = profiles[i];
  const depth = dirt ? "#554034" : "#363535";
  // Engine block below the bridge, with a ribbed alloy jacket on both sides.
  frame.box(depth, [0, -0.23, 0], [2.86, 0.08, 1.04]);
  frame.box(ink, [0, -0.014, 0], [2.76, 0.39, 1.03]);
  frame.box(graphite, [0, 0.095, 0], [1.09, 0.55, 1.32]);
  for (const d of sides) {
    frame.box(black, [0, 0.05, d * 0.68], [0.99, 0.45, 0.09]);
    for (let j = 0; j < 6; j++)
      frame.box(
        j % 2 ? graphite : steel,
        [0, -0.115 + 0.055 * j, d * 0.748],
        [0.92, 0.021, 0.1],
      );
    frame.tube(trim, [-0.52, 0.01, d * 0.8], [0.44, -0.135, d * 0.8], 0.033);
    frame.tube(steel, [0.5, -0.143, d * 0.78], [0.55, 0.18, d * 0.74], 0.063);
    frame.box(depth, [0, -0.228, d * 0.755], [1.33, 0.1, 0.14]);
    // Tubular side rails and diagonal braces leave the bay open below the plate.
    const z = d * (width + 0.09);
    frame.tube(black, [-0.78, -0.198, z], [0.82, -0.198, z], 0.051);
    frame.tube(black, [-0.78, -0.198, z], [-1.61, -0.135, d * 0.52], 0.051);
    frame.tube(black, [0.82, -0.198, z], [1.62, -0.135, d * 0.52], 0.051);
    for (const k of sides) {
      frame.tube(black, [0.77 * k, -0.198, z], [0.52 * k, h - 0.09, z], 0.046);
      frame.tube(
        graphite,
        [0.76 * k, -0.186, z],
        [1.04 * k, 0.39, d * 0.55],
        0.034,
      );
      frame.tube(black, [0.75 * k, -0.185, z], [0, 0.092, z], 0.038);
    }
    const plate = d * (width + 0.104);
    const corner = (x: number, y: number): XYZ => [x * d, y, plate];
    const a = corner(-0.6, h - 0.095),
      b = corner(0.6, h - 0.095),
      c = corner(0.707, 0.091),
      f = corner(-0.707, 0.091);
    panels.quad(white, a, b, c, f, decals.flank);
    frame.tube(black, a, b, 0.04);
    frame.tube(steel, [-0.63, 0.111, plate], [0.63, 0.111, plate], 0.013);
    frame.tube(black, c, f, 0.032);
    frame.tube(black, b, c, 0.029);
    frame.tube(black, f, a, 0.029);
    frame.tube(
      black,
      [rear, h - 0.025, d * (width + 0.025)],
      [front, h - 0.025, d * (width + 0.025)],
      0.052,
    );
    frame.box(
      color,
      [(front + rear) / 2, h - 0.079, d * (width + 0.04)],
      [front - rear, 0.093, 0.082],
    );
    for (const x of [rear, front]) {
      frame.tube(black, [x, h - 0.028, d * width], [x, h - 0.114, z], 0.056);
      frame.tube(
        steel,
        [x, h - 0.082, z],
        [x, h - 0.086, z + 0.066 * d],
        0.023,
        6,
      );
    }
  }
  // Folds are shared by the three top panels. No windscreen or driver's cell.
  panels.quad(
    white,
    [front, h, -width],
    [front, h, width],
    [rear, h, width],
    [rear, h, -width],
    decals.deck,
  );
  for (const k of sides) {
    const x = k > 0 ? front : rear,
      low = k > 0 ? nose : tail,
      w = k > 0 ? 0.555 : 0.604,
      end = 1.695 * k;
    const top = (d: number): XYZ => [x, h, d * width];
    const lip = (d: number): XYZ => [end, low, d * w];
    panels.quad(
      white,
      top(k),
      top(-k),
      lip(-k),
      lip(k),
      k > 0 ? decals.nose : decals.tail,
    );
    frame.tube(black, top(-1), top(1), 0.021);
    frame.tube(black, lip(-1), lip(1), 0.036);
    frame.box(
      ink,
      [k * 1.49, (low - 0.135) * 0.5, 0],
      [0.383, low + 0.135, 2 * w],
    );
    frame.tube(
      black,
      [k * 1.811, -0.149, -0.702],
      [k * 1.811, -0.149, 0.702],
      0.055,
    );
    for (const d of sides) {
      // Folded cheeks with vents between the strut and upper panel.
      const p: XYZ = [x, h - 0.024, d * width],
        q: XYZ = [end, low - 0.024, d * w];
      const a: XYZ = [x, 0.08, d * width],
        b: XYZ = [end, -0.087, d * w];
      if (k * d > 0) frame.quad(graphite, p, q, b, a);
      else frame.quad(graphite, q, p, a, b);
      for (let j = 0; j < 5; j++) {
        const u = 0.3 + 0.085 * j;
        frame.box(
          ink,
          [x + (end - x) * u, 0.194, d * (width + (w - width) * u + 0.009)],
          [0.047, 0.135 - 0.014 * j, 0.025],
          0,
          k * 0.32,
        );
      }
      frame.tube(black, p, q, 0.049, 10);
      // Reinforced hinge at the shoulder and a row of exposed fasteners.
      frame.tube(
        steel,
        [k * 0.85, h - 0.07, d * (width + 0.084)],
        [k * 0.85, h - 0.07, d * (width + 0.115)],
        0.04,
        6,
      );
      frame.tube(
        black,
        [k * 0.85, h - 0.07, d * (width + 0.115)],
        [k * 0.85, h - 0.07, d * (width + 0.128)],
        0.024,
        6,
      );
      for (let j = 0; j < 4; j++) {
        const u = 0.19 + j * 0.206;
        const bx = x + (end - x) * u,
          by = h + (low - h) * u - 0.092,
          bz = d * (width + (w - width) * u + 0.018);
        frame.tube(steel, [bx, by, bz - 0.036 * d], [bx, by, bz], 0.016, 6);
      }
      frame.tube(black, a, b, 0.04);
      frame.tube(
        steel,
        [k * 1.26, -0.168, 0.44 * d],
        [k * 1.81, -0.15, d * 0.585],
        0.038,
      );
      frame.tube(black, q, [k * 1.811, -0.147, d * 0.68], 0.049);
      frame.tube(
        steel,
        [k * 1.686, low - 0.014, d * (w + 0.01)],
        [k * 1.69, low - 0.014, d * (w + 0.073)],
        0.024,
        6,
      );
      // Lamp clusters sit in separate recessed black surrounds.
      const bar = k > 0 ? "#fff9d8" : "#ff190e";
      const y = low - 0.082;
      frame.box(black, [k * 1.702, y, d * 0.386], [0.07, 0.123, 0.311]);
      frame.box(
        k > 0 ? graphite : "#8b100c",
        [k * 1.738, y, d * 0.38],
        [0.008, 0.091, 0.28],
      );
      for (let n = 0; n < 3; n++) {
        const z = d * (0.287 + 0.093 * n);
        frame.box(bar, [k * 1.748, y, z], [0.02, 0.064, 0.076], 0, 0, 0, 3.4);
        frame.box(
          k > 0 ? white : "#ff6b34",
          [k * 1.76, y + 0.006, z],
          [0.005, 0.02, 0.066],
          0,
          0,
          0,
          3.6,
        );
      }
      if (k < 0) {
        frame.tube(
          graphite,
          [-1.439, -0.081, d * 0.4],
          [-1.845, -0.072, d * 0.4],
          0.101,
          14,
        );
        frame.tube(
          steel,
          [-1.836, -0.072, d * 0.4],
          [-1.905, -0.072, d * 0.4],
          0.102,
          14,
        );
        frame.tube(
          "#080808",
          [-1.905, -0.072, d * 0.4],
          [-1.909, -0.072, d * 0.4],
          0.09,
          14,
        );
        frame.add(
          new T.TorusGeometry(0.097, 0.009, 4, 14),
          alloy,
          [-1.911, -0.072, d * 0.4],
          undefined,
          rotation(Math.PI / 2),
        );
      }
    }
    for (let n = 0; n < 5; n++)
      frame.box(
        graphite,
        [k * 1.692, low - 0.061 - 0.037 * n, 0],
        [0.043, 0.014, 0.435],
      );
    frame.add(
      new T.TorusGeometry(0.068, 0.019, 5, 10),
      hot,
      [k * 1.865, -0.164, 0.096],
      [1, 0.85, 1],
      rotation(0, 0, Math.PI * 0.5),
    );
    if (i === 1 || i === 4 || i === 5) {
      frame.tube(color, [end, low + 0.025, -w], [end, low + 0.025, w], 0.034);
    }
  }
  frame.tube(black, [0, h - 0.01, 0], [0, h + 0.04, 0], 0.427, 24);
  frame.tube(steel, [0, h + 0.04, 0], [0, h + 0.066, 0], 0.39, 24);
  for (let j = 0; j < 10; j++) {
    const angle = (j * Math.PI) / 5;
    frame.box(
      steel,
      [0.399 * Math.cos(angle), h + 0.048, 0.399 * Math.sin(angle)],
      [0.043, 0.03, 0.043],
      -angle,
    );
  }
  const start = frame.positions.length / 3;
  for (const k of sides)
    for (const d of sides) {
      const top: XYZ = [k * 0.85, h - 0.069, d * (width + 0.014)],
        bottom: XYZ = [k * axle, hub, d * 1.155];
      frame.tube(black, [k * 0.63, 0.256, d * 0.605], top, 0.045);
      frame.tube(
        steel,
        [k * 0.832, h - 0.068, d * (width - 0.11)],
        [k * 0.866, h - 0.066, d * (width + 0.1)],
        0.056,
      );
      for (const offset of [-0.415, 0.415]) {
        frame.tube(
          steel,
          [k * axle + offset, -0.164, d * 0.516],
          [k * axle, hub - 0.069, d * 1.144],
          0.04,
        );
        frame.tube(
          graphite,
          [k * axle + offset * 0.71, 0.099, d * 0.513],
          [k * axle, hub + 0.071, d * 1.144],
          0.032,
        );
      }
      frame.tube(
        black,
        [k * axle, hub, d * 0.497],
        [k * axle, hub, d * 1.192],
        0.073,
      );
      coil(frame, top, bottom, i % 2 ? color : trim);
    }
  const cage = frame.finish(0.492, 0.48);
  const armor = panels.finish(0.612, 0.15, livery(i, dirt));
  armor.material.envMapIntensity = 0.54;
  return { cage, armor, start, h };
}

// Spring helix and its polished central damper, aligned once in body space.
function coil(parts: Parts, top: XYZ, bottom: XYZ, c: string) {
  const a = new T.Vector3(...top),
    axis = new T.Vector3(...bottom).sub(a);
  const u = new T.Vector3(0, 0, 1).cross(axis).normalize(),
    v = axis.clone().cross(u).normalize();
  const point = (s: number) => a.clone().addScaledVector(axis, s);
  parts.tube(steel, top, bottom, 0.044);
  parts.tube(black, top, point(0.68).toArray(), 0.062);
  for (const s of [0.083, 0.821])
    parts.tube(
      graphite,
      point(s).toArray(),
      point(s + 0.066).toArray(),
      0.112,
      10,
    );
  class Helix extends T.Curve<T.Vector3> {
    constructor() {
      super();
    }
    getPoint(t: number) {
      return point(0.137 + t * 0.69)
        .addScaledVector(u, Math.cos(t * 14 * Math.PI) * 0.091)
        .addScaledVector(v, Math.sin(t * 14 * Math.PI) * 0.091);
    }
  }
  const path = new Helix();
  parts.add(new T.TubeGeometry(path, 56, 0.022, 5), c);
}

function beacon(kind: Gadget, i: number) {
  const p = new Parts(),
    light = new Parts(),
    color = paint[i];
  const lamp = {
    lazo: "#14e9ff",
    pulso: "#ff2660",
    cometa: "#82fa2a",
    tinta: "#b93dff",
    nada: "#c0f4ff",
  }[kind];
  const zRing = rotation(0, 0, Math.PI / 2),
    xRing = rotation(Math.PI / 2);
  function cable(c: string, r: number, ...points: XYZ[]) {
    const curve = new T.CatmullRomCurve3(
      points.map((pt) => new T.Vector3(...pt)),
    );
    p.add(new T.TubeGeometry(curve, 9, r, 5), c);
  }
  // The rotating instrument sits in a low, chamfered aluminium cradle.
  p.tube(ink, [0, 0.063, 0], [0, 0.138, 0], 0.362, 16);
  p.add(
    new T.CylinderGeometry(0.264, 0.353, 0.11, 8),
    steel,
    [0, 0.18, 0],
    undefined,
    rotation(Math.PI / 8),
  );
  p.tube(ink, [0, 0.224, 0], [0, 0.258, 0], 0.272, 12);
  p.tube(graphite, [0, 0.258, 0], [0, 0.278, 0], 0.241, 12);
  for (const s of sides) {
    const z = s * 0.305;
    p.box(color, [0, 0.18, z], [0.283, 0.102, 0.082], 0, 0, -s * 0.42);
    p.tube(ink, [0, 0.184, z], [0, 0.184, s * 0.37], 0.056, 10);
    p.tube(alloy, [0, 0.184, s * 0.369], [0, 0.184, s * 0.379], 0.038, 6);
    p.box(black, [s * 0.295, 0.168, 0], [0.064, 0.095, 0.262], 0, s * 0.36);
    light.box(lamp, [s * 0.331, 0.17, 0], [0.018, 0.038, 0.222], 0, s * 0.36);
    cable(
      s > 0 ? accent[i] : black,
      0.016,
      [-0.163, 0.12, z],
      [-0.242, 0.218, z],
      [-0.165, 0.28, s * 0.21],
      [-0.061, 0.252, s * 0.164],
    );
  }
  if (kind === "lazo") {
    // Split protective rim with a luminous inner loop and two side pivots.
    p.add(
      new T.TorusGeometry(0.183, 0.05, 8, 22),
      graphite,
      [0, 0.392, 0],
      undefined,
      xRing,
    );
    light.add(
      new T.TorusGeometry(0.147, 0.024, 6, 22),
      lamp,
      [0, 0.392, 0],
      undefined,
      xRing,
    );
    for (const s of sides) {
      p.add(
        new T.TorusGeometry(0.19, 0.015, 5, 22),
        alloy,
        [s * 0.051, 0.392, 0],
        undefined,
        xRing,
      );
      light.add(
        new T.TorusGeometry(0.16, 0.02, 5, 22),
        lamp,
        [s * 0.048, 0.392, 0],
        undefined,
        xRing,
      );
      p.box(ink, [0, 0.34, s * 0.204], [0.15, 0.16, 0.065], 0, 0, s * 0.18);
      p.box(
        color,
        [0, 0.355, s * 0.234],
        [0.126, 0.104, 0.055],
        0,
        0,
        s * 0.18,
      );
      p.tube(black, [0, 0.347, s * 0.236], [0, 0.347, s * 0.272], 0.031, 8);
      p.tube(steel, [0, 0.347, s * 0.272], [0, 0.347, s * 0.285], 0.018, 6);
      cable(
        black,
        0.019,
        [s * 0.25, 0.228, 0],
        [s * 0.23, 0.335, 0],
        [s * 0.144, 0.361, s * 0.168],
        [0, 0.325, s * 0.219],
      );
    }
    p.box(ink, [0, 0.594, 0], [0.136, 0.07, 0.112]);
    p.box(color, [0, 0.622, 0], [0.12, 0.02, 0.089]);
  } else if (kind === "pulso") {
    light.add(new T.OctahedronGeometry(0.188), lamp, [0, 0.397, 0]);
    p.add(
      new T.TorusGeometry(0.201, 0.017, 5, 16),
      graphite,
      [0, 0.403, 0],
      undefined,
      zRing,
    );
    for (const s of sides) {
      cable(
        steel,
        0.019,
        [s * 0.225, 0.22, 0],
        [s * 0.208, 0.45, 0],
        [s * 0.091, 0.535, 0],
        [0, 0.562, 0],
      );
      p.box(color, [s * 0.211, 0.305, 0], [0.071, 0.127, 0.107], 0, s * 0.14);
      p.box(ink, [0, 0.384, s * 0.193], [0.135, 0.041, 0.056]);
    }
    p.tube(black, [0, 0.549, 0], [0, 0.591, 0], 0.076, 8);
    light.tube(lamp, [0, 0.588, 0], [0, 0.603, 0], 0.042, 8);
  } else if (kind === "tinta") {
    light.tube(lamp, [0, 0.276, 0], [0, 0.466, 0], 0.164, 12);
    p.tube(black, [0, 0.348, 0], [0, 0.372, 0], 0.169, 12);
    for (let j = 0; j < 6; j++) {
      const a = (Math.PI * j) / 3,
        x = 0.187 * Math.sin(a),
        z = 0.187 * Math.cos(a);
      p.tube(steel, [x, 0.264, z], [x, 0.48, z], 0.022, 6);
    }
    p.tube(black, [0, 0.455, 0], [0, 0.493, 0], 0.214, 12);
    p.add(
      new T.CylinderGeometry(0.139, 0.193, 0.048, 12),
      color,
      [0, 0.513, 0],
    );
    p.tube(graphite, [0, 0.53, 0], [0, 0.561, 0], 0.111, 8);
    light.tube(lamp, [0, 0.561, 0], [0, 0.571, 0], 0.076, 8);
    for (const s of sides)
      cable(
        black,
        0.023,
        [s * 0.29, 0.174, 0],
        [s * 0.28, 0.4, 0],
        [s * 0.219, 0.458, 0],
        [s * 0.148, 0.475, 0],
      );
  } else if (kind === "cometa") {
    light.add(new T.IcosahedronGeometry(0.171, 1), lamp, [0, 0.425, 0]);
    for (const s of sides) {
      p.add(
        new T.TorusGeometry(0.187, 0.016, 5, 20),
        s > 0 ? alloy : ink,
        [0, 0.425, 0],
        undefined,
        rotation(0, s * 0.54, Math.PI / 2),
      );
      p.box(black, [0, 0.332, s * 0.203], [0.093, 0.163, 0.05]);
      p.box(color, [0, 0.35, s * 0.225], [0.073, 0.106, 0.044]);
      cable(
        graphite,
        0.018,
        [0, 0.345, s * 0.234],
        [0, 0.516, s * 0.195],
        [0, 0.606, s * 0.09],
        [0, 0.621, 0],
      );
    }
    p.tube(steel, [0, 0.606, 0], [0, 0.642, 0], 0.055, 8);
  } else {
    p.tube(black, [0, 0.274, 0], [0, 0.31, 0], 0.183, 12);
    p.tube(color, [0, 0.306, 0], [0, 0.317, 0], 0.139, 12);
  }
  const turret = p.finish(0.435, 0.39);
  const lens = light.finish(0.265, 0.1);
  lens.castShadow = lens.receiveShadow = false;
  lens.material.emissive.set(lamp);
  turret.add(lens);
  return { turret, lens };
}

function exhaust() {
  const shape = new T.CylinderGeometry(0.009, 0.11, 1.45, 9, 5, true);
  const glow: number[] = [];
  const uv = shape.attributes.uv;
  for (let j = 0; j < uv.count; j++) {
    const t = uv.getY(j);
    glow.push((1 - t) ** 7, 1 - t, 0.99, 1 - t * t);
  }
  shape.setAttribute("color", new T.Float32BufferAttribute(glow, 4));
  const jets = new T.InstancedMesh(
    shape,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      blending: T.AdditiveBlending,
    }),
    2,
  );
  jets.visible = false;
  jets.boundingSphere = new T.Sphere(new T.Vector3(-2.51, 0, 0), 1.68);
  return jets;
}

function contactShadow() {
  // Grid nodes coincide with the four wheel patches. The same height samples
  // drive the suspension on cambers and keep the shadow on the ground.
  const geo = new T.PlaneGeometry(4 * axle, 4 * track, 4, 4).rotateX(
    -Math.PI / 2,
  );
  const map = texture(256, 256, (g) => {
    function spot(x: number, y: number, w: number, h: number, opacity: number) {
      g.save();
      g.translate(x, y);
      g.scale(w, h);
      const grad = g.createRadialGradient(0, 0, 0.12, 0, 0, 1);
      grad.addColorStop(0, "rgba(19,12,7," + opacity + ")");
      grad.addColorStop(1, "rgba(19,12,7,0)");
      g.fillStyle = grad;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    spot(128, 128, 128, 95, 0.89);
    spot(128, 128, 118, 69, 0.62);
    for (const x of [64, 192])
      for (const y of [64, 192]) {
        spot(x, y, 42, 29, 0.88);
        spot(x, y, 19, 22, 0.94);
      }
  });
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
}

function dents(g: T.BufferGeometry, count = g.attributes.position.count) {
  const p = g.attributes.position;
  const base = p.array.slice(0, count * 3);
  return (damage: number) => {
    for (let j = 0; j < count; j++) {
      const x = base[3 * j],
        y = base[3 * j + 1],
        z = base[3 * j + 2];
      const dent = damage * Math.max(0, Math.abs(x) - 0.94);
      p.setXYZ(
        j,
        x - dent * Math.sign(x) * 0.33,
        y + dent * 0.148 * Math.sin(z * 8 + x * 6),
        z + dent * Math.cos(x * 9 + y * 3) * 0.114,
      );
    }
    p.needsUpdate = true;
  };
}

// The near ends of the wishbones follow the chassis, the far ends follow
// the unsprung hubs. Store linear blend weights once, in vertex order.
function suspension(g: T.BufferGeometry, start: number) {
  const p = g.attributes.position;
  const weights = new Float32Array(p.count - start);
  const corners = new Uint8Array(weights.length);
  const base = p.array.slice(start * 3);
  for (let j = 0; j < weights.length; j++) {
    const x = p.getX(j + start),
      z = p.getZ(j + start);
    corners[j] = (x > 0 ? 2 : 0) + (z > 0 ? 1 : 0);
    weights[j] = T.MathUtils.smoothstep(Math.abs(z), 0.75, 1.147);
  }
  return (offsets: T.Vector3[]) => {
    for (let j = 0; j < weights.length; j++) {
      const o = offsets[corners[j]],
        w = weights[j],
        a = 3 * j;
      p.setXYZ(
        j + start,
        base[a] + o.x * w,
        base[a + 1] + o.y * w,
        base[a + 2] + o.z * w,
      );
    }
    p.needsUpdate = true;
  };
}

export function buggy(i: number, scene: T.Group, road: Road, kind: Gadget) {
  const root = new T.Group(),
    body = new T.Group();
  const { cage, armor, start, h } = chassis(i, road.dirt);
  const { turret, lens } = beacon(kind, i);
  turret.position.y = h;
  const tires = wheels(scene, paint[i], road.dirt, i);
  const distant = wheels(scene, paint[i], road.dirt, i, false);
  distant.instanceMatrix = tires.instanceMatrix;
  const wheelLOD = new T.LOD().addLevel(tires, 0).addLevel(distant, 16, 0.11);
  const shadow = contactShadow();
  root.add(body, wheelLOD, shadow);
  body.add(cage, armor, turret);
  scene.add(root);
  const jets = exhaust();
  body.add(jets);
  const updateFrame = dents(cage.geometry, start),
    updatePanels = dents(armor.geometry),
    updateCoils = suspension(cage.geometry, start);
  const inverse = new T.Quaternion(),
    matrix = new T.Matrix4();
  const offsets = Array.from({ length: 4 }, () => new T.Vector3());
  const steerMatrix = new T.Matrix4();
  const grid = shadow.geometry.attributes.position;
  let life = 100;
  return (p: Pose, t: number) => {
    root.visible = !i || !p.finished;
    if (!root.visible) return;
    root.position.set(p.x, p.y, p.z);
    root.rotation.y = p.yaw;
    body.rotation.set(p.bank, 0, p.pitch, "ZXY");
    inverse.copy(body.quaternion).invert();
    const at = road.at(p.s),
      delta = p.yaw + Math.atan2(at.v, at.u);
    const sin = Math.sin(delta),
      cos = Math.cos(delta);
    const height = road.height(p.s, p.d);
    for (let j = 0; j < grid.count; j++) {
      const x = grid.getX(j),
        z = grid.getZ(j);
      grid.setY(
        j,
        road.height(p.s + x * cos + z * sin, p.d + z * cos - x * sin) - height,
      );
    }
    grid.needsUpdate = true;
    shadow.position.y = height - p.y + 0.04;
    shadow.material.opacity = 0.77 / Math.max(1, p.y - height);
    let n = 0;
    for (const k of sides)
      for (const d of sides) {
        const x = k * axle,
          z = d * track;
        const rise = grid.getY((d + 2) * 5 + 2 + k);
        const tilt = x * Math.sin(p.pitch);
        const y =
          hub +
          (p.air
            ? tilt - 0.12
            : p.compress + T.MathUtils.clamp(rise, tilt - 0.21, tilt + 0.21));
        matrix.makeRotationZ(-p.spin);
        if (k > 0) matrix.premultiply(steerMatrix.makeRotationY(p.steer));
        if (d < 0) matrix.scale(flip);
        matrix.setPosition(x, y, z);
        tires.setMatrixAt(n, matrix);
        offsets[n].set(x, y, z).applyQuaternion(inverse);
        offsets[n].x -= x;
        offsets[n].y -= hub;
        offsets[n].z -= z;
        n++;
      }
    tires.instanceMatrix.needsUpdate = true;
    updateCoils(offsets);
    lens.material.emissiveIntensity =
      0.33 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(4 * t + i), 4);
    turret.rotation.y = kind === "nada" ? 0.25 * Math.sin(1.5 * t) : t * 2.24;
    const damage = 1 - p.life / 100;
    jets.visible = p.boost;
    if (p.boost) {
      for (const [index, d] of sides.entries()) {
        const length = 0.89 + 0.13 * Math.sin(t * 57 + d);
        const dent = damage * 0.966,
          z = d * 0.4;
        matrix.makeRotationZ(Math.PI / 2);
        matrix.elements[4] *= length;
        matrix.setPosition(
          -1.896 + dent * 0.33 - 0.725 * length,
          -0.072 + dent * 0.148 * Math.sin(z * 8 - 1.906 * 6),
          z + dent * 0.114 * Math.cos(-1.906 * 9 - 0.072 * 3),
        );
        jets.setMatrixAt(index, matrix);
      }
      jets.instanceMatrix.needsUpdate = true;
    }
    const flash = p.flash > 0.03 ? "#a23c0c" : p.repair ? "#00896b" : "#000000";
    armor.material.emissiveIntensity = cage.material.emissiveIntensity =
      p.repair ? 0.56 : 0.68 * (p.flash / 0.22) ** 2;
    cage.material.emissive.set(flash);
    armor.material.emissive.set(flash);
    if (life !== p.life) {
      life = p.life;
      updateFrame(damage);
      updatePanels(damage);
    }
  };
}
const flip = new T.Vector3(-1, 1, -1);
