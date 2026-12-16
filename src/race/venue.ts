import * as T from "three";
import { Batch, seed, type XYZ } from "./mesh";
import type { Road } from "./track";
import { Sheet, place } from "./venueMesh";
import { landscape } from "./venueLandscape";
import {
  concrete,
  crowd,
  linkFence,
  sponsors,
  wornPaint,
  panelCount,
} from "./venuePaint";

const black = "#202123",
  steel = "#7c8283",
  aluminum = "#b4b7b6",
  red = "#c82715",
  white = "#e1e1d7",
  gold = "#ffbb08";
type Point = (x: number, y: number, z: number) => XYZ;

function station(road: Road, s: number, d: number) {
  const p = road.at(s, d);
  const point: Point = (x, y, z) => [
    p.x + x * p.u - z * p.v,
    p.y + y,
    p.z + x * p.v + z * p.u,
  ];
  return { point, yaw: -Math.atan2(p.v, p.u) };
}

// Panels are authored from bottom left to top left, as seen from the road.
function sign(
  sheet: Sheet,
  tile: number,
  a: XYZ,
  b: XYZ,
  c: XYZ,
  d: XYZ,
  u = 0.003,
  v = 0.997,
) {
  const top = 1 - tile / panelCount;
  sheet.panel(
    a,
    b,
    c,
    d,
    u,
    top - 0.97 / panelCount,
    v,
    top - 0.03 / panelCount,
  );
}

function markings(scene: T.Scene, road: Road) {
  const paint = new Sheet();
  function patch(s: number, t: number, l: number, r: number, color: string) {
    const p = (x: number, d: number) => place(road, x, d, 0.032);
    const n = Math.ceil((t - s) / 0.39),
      m = Math.ceil((r - l) / 0.45);
    const c = new T.Color(color);
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const x = s + (i / n) * (t - s),
          z = l + (j / m) * (r - l);
        const k = paint.vertex(p(x, z), z * 0.8, x * 0.8, c),
          a = k - m - 1;
        if (i && j) paint.indices.push(a - 1, a, k, k, k - 1, a - 1);
      }
  }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 30; i++) {
      const d = -9 + i * 0.6;
      patch(
        j * 0.6,
        j * 0.6 + 0.6,
        d,
        d + 0.6,
        (i + j) % 2 ? "#181614" : white,
      );
    }
  for (const x of [-0.1, 1.2]) patch(x, x + 0.1, -9, 9, white);
  for (let i = 0; i < 3; i++)
    for (const d of [-2.35, 2.35]) {
      const s = -14 + i * 5.7 + 2;
      patch(s, s + 0.16, d - 1.9, d + 1.9, white);
      for (const sign of [-1, 1])
        patch(
          s - 1.18,
          s,
          d + 1.83 * sign - 0.07,
          d + 1.83 * sign + 0.07,
          white,
        );
    }
  patch(6, 32, 3.9, 4.1, gold);
  for (let i = 0; i <= 4; i++) {
    const s = 6 + i * 6.5;
    patch(s, s + 0.14, 4.1, 8.84, white);
  }
  const mesh = paint.finish(scene, wornPaint(), true, 0.43);
  mesh.material.polygonOffset = true;
  mesh.material.polygonOffsetFactor = -1;
  mesh.material.polygonOffsetUnits = -1;
  mesh.material.transparent = true;
  mesh.material.opacity = 0.84;
  mesh.material.depthWrite = false;
}

function gantry(scene: T.Scene, road: Road, atlas: T.Texture) {
  const a = new Batch(),
    banner = new Sheet(),
    { point: p, yaw } = station(road, 0, 0);
  const beam = (a1: XYZ, a2: XYZ, r: number) => a.tube(aluminum, a1, a2, r);
  for (const dir of [-1, 1]) {
    const z = dir * 10.35;
    a.box(black, p(0, 0.8, z), [1.45, 2.8, 1.37], yaw);
    for (const x of [-0.44, 0.44]) {
      for (const d of [-0.48, 0.48])
        beam(p(x, 0.9, z + d), p(x, 7.66, z + d), 0.077);
      for (let j = 0; j < 6; j++) {
        const d = j % 2 ? 0.48 : -0.48;
        beam(p(x, 1.84 + j, z + d), p(x, 2.84 + j, z - d), 0.047);
      }
      beam(p(x, 5.93, -10.84), p(x, 5.93, 10.84), 0.11);
      beam(p(x, 7.78, -10.84), p(x, 7.78, 10.84), 0.11);
    }
    for (let i = 2; i <= 7; i++)
      beam(p(-0.44, i, z - dir * 0.48), p(0.44, i, z - dir * 0.48), 0.08);
    const x = -0.733;
    sign(
      banner,
      7,
      p(x, 0.42, z - 0.66),
      p(x, 0.42, z + 0.66),
      p(x, 1.95, z + 0.66),
      p(x, 1.95, z - 0.66),
      0.01,
      0.17,
    );
    sign(
      banner,
      0,
      p(dir * 0.5, 6.05, dir * 9.8),
      p(dir * 0.5, 6.05, -dir * 9.8),
      p(dir * 0.5, 7.66, -dir * 9.8),
      p(dir * 0.5, 7.66, dir * 9.8),
    );
  }
  for (let j = -10; j <= 10; j++) {
    const x = j % 2 ? 0.44 : -0.44;
    beam(p(x, 7.78, j), p(-x, 7.78, j + 1), 0.04);
    beam(p(x, 5.93, j), p(-x, 5.93, j + 1), 0.04);
  }
  a.box(black, p(0, 5.51, 0), [0.62, 0.77, 3.62], yaw);
  for (let j = -2; j <= 2; j++) {
    a.tube("#090909", p(-0.29, 5.5, j * 0.69), p(-0.51, 5.5, j * 0.69), 0.31);
    a.tube("#64f085", p(-0.51, 5.5, j * 0.69), p(-0.54, 5.5, j * 0.69), 0.225);
  }
  const truss = a.finish();
  truss.castShadow = true;
  scene.add(truss);
  const cloth = banner.finish(scene, atlas, false);
  cloth.castShadow = true;
  // Drop the crossbar only when the camera is on it or looking through
  // it from overhead. Both geometries are unique to this fixture.
  for (const mesh of [truss, cloth])
    mesh.onBeforeRender = (_, __, camera, geometry) => {
      const v = camera.position;
      const d = v.x * Math.cos(yaw) - v.z * Math.sin(yaw);
      const hidden = Math.abs(d) < 1.5 && v.y > 4.85 && v.y < 9.5;
      geometry.setDrawRange(0, hidden ? 0 : Infinity);
    };
}

function trackside(scene: T.Scene, road: Road, a: Batch, ads: Sheet) {
  const walls = new Sheet(),
    wire = new Sheet();

  for (const side of [-1, 1]) {
    const spans =
      side < 0
        ? [
            [524, road.length + 38],
            [72, 89],
            [99, 141],
            [160, 209],
            [223, 248],
            [340, 391],
            [410, 441],
            [477, 513],
          ]
        : [
            [537, road.length + 34],
            [58, 84],
            [115, 137],
            [184, 222],
            [272, 318],
            [390, 418],
            [488, 505],
          ];
    for (const [start, end] of spans) {
      const fence =
        start === 524 || start === 160 || start === 340 || start === 537;
      const n = Math.ceil((end - start) / 3.1);
      const p = (s: number, d: number, h: number) =>
        place(road, s, d * side, h);
      for (let j = 0; j < n; j++) {
        const s = start + ((end - start) * j) / n,
          t = start + ((end - start) * (j + 1)) / n;
        const mid = (s + t) * 0.5;
        const tint = new T.Color().setScalar(0.87 + Math.sin(j * 7.5) * 0.11);
        for (const [from, to, u] of [
          [s, mid, 0],
          [mid, t, 0.5],
        ]) {
          walls.panel(
            p(from, 9.07, -0.33),
            p(to, 9.07, -0.33),
            p(to, 9.25, 0.94),
            p(from, 9.25, 0.94),
            u,
            0,
            u + 0.5,
            1,
            tint,
          );
          walls.panel(
            p(from, 9.25, 0.94),
            p(to, 9.25, 0.94),
            p(to, 9.68, 0.94),
            p(from, 9.68, 0.94),
            u,
            0.72,
            u + 0.5,
            1,
          );
          walls.panel(
            p(from, 9.68, 0.94),
            p(to, 9.68, 0.94),
            p(to, 9.68, -0.23),
            p(from, 9.68, -0.23),
            u,
            1,
            u + 0.5,
            0,
          );
        }
        if (!j || j === n - 1) {
          const x = j ? t : s;
          walls.panel(
            p(x, 9.07, -0.32),
            p(x, 9.68, -0.32),
            p(x, 9.68, 0.94),
            p(x, 9.25, 0.94),
          );
        }
        const pit = side > 0 && road.wrap(s) < 34;
        if (fence && !pit) {
          const f = (x: number, h: number) => p(x, 10.18, h);
          wire.panel(
            f(s, 0.45),
            f(t, 0.45),
            f(t, 3.13),
            f(s, 3.13),
            0,
            0,
            6,
            4,
          );
          a.box(steel, f(s, 1.75), [0.058, 2.96, 0.058]);
          a.tube(steel, f(s, 3.13), f(t, 3.13), 0.023);
        }
        if (j % 2 === 0 && j + 1 < n && !pit) {
          const tile = [1, 2, 4, 2, 1, 4][Math.floor(j / 2) % 6];
          const skip =
            Math.abs(road.height(t + 3) - road.height(s)) > 1.8 ||
            (!fence && j % 6 === 2);
          if (skip) continue;
          const s0 = s + 0.07,
            s1 = t + (t - s) - 0.07;
          const left = side < 0 ? s0 : s1,
            right = side < 0 ? s1 : s0;
          for (let k = 0; k < 4; k++) {
            const l = left + ((right - left) * k) / 4,
              r = left + ((right - left) * (k + 1)) / 4;
            sign(
              ads,
              tile,
              p(l, 9.044, 0.11),
              p(r, 9.044, 0.11),
              p(r, 9.16, 0.86),
              p(l, 9.16, 0.86),
              k / 4,
              (k + 1) / 4,
            );
          }
        }
      }
    }
  }
  walls.finish(scene, concrete());
  const chain = wire.finish(scene, linkFence(), false, 0.055);
  chain.material.transparent = true;
  chain.material.depthWrite = false;
  chain.material.opacity = 0.56;
  for (const [start, side] of [
    [98, -1],
    [149, -1],
    [233, -1],
    [294, 1],
    [333, -1],
    [424, -1],
    [508, -1],
  ]) {
    for (let j = 0; j < 3; j++) {
      const { point: p } = station(road, start + 6 * j, side * 11);
      const q = (x: number, y: number) => p(-x * side * 0.68, y, x * 0.74);
      for (const k of [-1, 1]) {
        const post = (y: number) =>
          p(-k * side * 0.68 + 0.09, y, k * 0.74 + side * 0.09);
        a.tube(steel, post(-0.8), post(2.58), 0.067);
      }
      sign(
        ads,
        3,
        q(-1.5, 1.19),
        q(1.5, 1.19),
        q(1.5, 2.66),
        q(-1.5, 2.66),
        side < 0 ? 0.002 : 0.25,
        side < 0 ? 0.25 : 0.002,
      );
    }
  }
}

function tyres(scene: T.Scene, road: Road) {
  // Weld each stack into one surface. Internal sidewalls and treads
  // against the bank are omitted.
  const section: number[][] = [];
  for (let j = 0; j < 4; j++) {
    const y = j * 0.26;
    section.push(
      [0.364, y, 0.14],
      [0.423, y + 0.044, 0.78],
      [0.423, y + 0.216, 0.94],
    );
  }
  section.push([0.364, 1.04, 0.31], [0.226, 1.04, 0.16], [0.226, 0.85, 0.025]);
  const ring = new T.LatheGeometry(
    section.map(([x, y]) => new T.Vector2(x, y)),
    9,
  );
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const colors = new Float32Array(ring.attributes.position.count * 3);
  for (let i = 0; i < ring.attributes.position.count; i++) {
    const shade = section[i % section.length][2];
    colors.fill(shade, i * 3, i * 3 + 3);
  }
  ring.setAttribute("color", new T.BufferAttribute(colors, 3));
  const centers = [
    [38, -1],
    [73, -1],
    [91, 1],
    [141, -1],
    [155, 1],
    [262, -1],
    [285, -1],
    [320, 1],
    [349, 1],
    [445, -1],
    [469, 1],
    [514, -1],
    [528, 1],
  ];
  const wheels = new T.InstancedMesh(ring, mat, centers.length * 5);
  let index = 0;
  for (const [s, side] of centers)
    for (let i = 0; i < 5; i++) {
      const p = place(road, s + i * 0.86, side * 9.59, -0.03);
      wheels.setMatrixAt(index, new T.Matrix4().makeTranslation(...p));
      wheels.setColorAt(index++, new T.Color(i === 2 ? "#b89428" : "#303033"));
    }
  scene.add(wheels);
}

function spectators(scene: T.Scene, road: Road, a: Batch, ads: Sheet) {
  const fans = new Sheet();
  const rand = seed(420);
  for (const [s, span, rows] of [
    [-24, 20, 4],
    [-3, 20, 5],
    [18, 20, 7],
    [173, 19, 7],
    [191, 19, 7],
    [355, 19, 8],
    [374, 19, 8],
  ]) {
    const { point, yaw } = station(road, s, -15);
    const p: Point = (x, y, z) => point(x, y - (s < 0 ? 0.42 : 0), z);
    const w = span / 2,
      b = rows * 0.96;
    a.box("#383936", p(0, -1, -b * 0.5), [span, 6.5, b + 0.4], yaw);
    for (let j = 0; j < rows; j++) {
      const h = 2.5 + j * 0.57,
        z = -0.96 * j;
      a.box(
        j % 2 ? "#59574e" : "#454749",
        p(0, h - 0.42, z),
        [span, 0.78, 1],
        yaw,
      );
      a.box("#6b6a66", p(0, h - 0.09, z + 0.494), [span, 0.077, 0.04], yaw);
      const x = w - 0.57 - rand() * 0.29,
        v = Math.floor(rand() * 4) * 0.25;
      const c = new T.Color().setScalar(0.73 + rand() * 0.18);
      fans.panel(
        p(-x, h - 0.06, z),
        p(x, h - 0.06, z),
        p(x, h + 1.53, z),
        p(-x, h + 1.53, z),
        0.004,
        v + 0.006,
        0.996,
        v + 0.245,
        c,
      );
      for (const dir of [-1, 1])
        a.box(steel, p((w - 0.37) * dir, h - 0.09, z), [0.75, 0.17, 0.99], yaw);
    }
    const roof = rows * 0.57 + 4.16;
    for (let j = 0; j <= 4; j++) {
      const x = -w + 0.2 + (j * (span - 0.4)) / 4;
      if (s === 18)
        a.box(steel, p(x, (roof - 1) / 2, -b + 0.83), [0.18, roof, 0.23], yaw);
      a.box(steel, p(x, 2, 0.83), [0.105, 3.4, 0.105], yaw);
      if (s === 18) {
        a.tube(steel, p(x, roof - 0.6, -b), p(x, roof - 1.4, 1.46), 0.091);
        a.tube(
          aluminum,
          p(x, roof - 1.38, 1.46),
          p(x, roof - 2.47, -b + 0.85),
          0.08,
        );
      }
    }
    a.box(steel, p(0, 3.65, 0.83), [span, 0.056, 0.056], yaw);
    for (const dir of [-1, 1]) {
      const x = (w - 0.16) * dir;
      a.tube(aluminum, p(x, 3.6, 0.8), p(x, roof - 1.26, -b + 0.43), 0.05);
    }
    if (s === 18) {
      a.box(
        "#a6a8a4",
        p(0, roof - 0.85, -b / 2 + 0.48),
        [span, 0.15, b + 2.77],
        yaw,
        0,
        0.085,
      );
      a.box(red, p(0, roof - 1.45, 1.77), [span, 0.43, 0.14], yaw);
    }
    sign(
      ads,
      8,
      p(-w, 1.08, 0.94),
      p(w, 1.08, 0.94),
      p(w, 2.33, 0.94),
      p(-w, 2.33, 0.94),
    );
  }
  fans.finish(scene, crowd(), false, 0.37);
}

function paddock(road: Road, a: Batch, ads: Sheet) {
  // Open service bays with a pitched awning and equipment behind the wall.
  for (let i = 0; i < 5; i++) {
    const { point: p, yaw } = station(road, 8.55 + i * 5.24, 12.55);
    const color = [red, white, black, red, gold][i];
    a.box("#373836", p(0, 0.19, 0), [5.18, 1.46, 5.9], yaw);
    a.box("#181b1d", p(0, 2.23, 2.63), [5.18, 3.32, 0.2], yaw);
    for (const dir of [-1, 1]) {
      a.box(steel, p(dir * 2.41, 1.87, -2.56), [0.11, 3.85, 0.11], yaw);
      a.box(
        color,
        p(dir * 1.29, 4.37, 0),
        [2.83, 0.12, 5.98],
        yaw,
        -dir * 0.38,
      );
      a.box(color, p(dir * 2.45, 2.64, 0.97), [0.06, 2.65, 4.14], yaw);
      a.box(red, p(dir * 1.59, 1.47, -1.69), [1.14, 1.22, 0.85], yaw);
      for (let n = 0; n < 4; n++)
        a.box(
          black,
          p(dir * 1.59, 1.69 - n * 0.17, -2.13),
          [1.01, 0.065, 0.07],
          yaw,
        );
      a.box(steel, p(dir * 1.59, 2.11, -1.69), [1.26, 0.1, 0.9], yaw);
    }
    a.box(color, p(0, 3.62, -2.95), [5.2, 0.58, 0.12], yaw);
    sign(
      ads,
      i % 2 ? 2 : 5,
      p(2.57, 2.95, -3.03),
      p(-2.57, 2.95, -3.03),
      p(-2.57, 3.83, -3.03),
      p(2.57, 3.83, -3.03),
    );
  }
}

function fixtures(road: Road, a: Batch, ads: Sheet) {
  for (const [s, side] of [
    [-37, -1],
    [-8, -1],
    [34, -1],
    [154, -1],
    [210, -1],
    [342, -1],
    [395, -1],
    [22, 1],
    [265, 1],
  ]) {
    const { point: p, yaw } = station(road, s, side * 17.3);
    const z = side * -1;
    a.box(steel, p(0, 6, 0), [0.31, 21, 0.31], yaw);
    a.box(black, p(0, 15, 0.24 * z), [4.23, 2.1, 0.38], yaw);
    for (let j = -3; j <= 3; j++)
      for (let k = -1; k <= 1; k++)
        a.box(
          "#fffbe2",
          p(j * 0.58, 15 + k * 0.62, 0.46 * z),
          [0.49, 0.48, 0.18],
          yaw,
          0,
          z * 0.17,
        );
  }
  for (const side of [-1, 1])
    for (const s of [
      -29, -20, -12, -5, 4, 15, 24, 54, 64, 116, 127, 172, 181, 190, 224, 236,
      275, 285, 354, 366, 378, 409, 419, 465, 476, 514,
    ]) {
      if (side > 0 && s > 0 && s < 32) continue;
      const local = side < 0 && s < 10;
      const { point: p, yaw } = station(road, s, side * (local ? 15.8 : 11.46));
      const lift = local ? 0.16 + 0.42 * Math.sin(s * 4) : 0;
      a.box(steel, p(0, 2.65 + lift, 0), [0.055, 6.24, 0.055], yaw);
      const tile = local
        ? s === -5 || s === -20
          ? 6
          : s === 4
            ? 1
            : 7
        : [7, 1, 6][Math.abs(Math.floor(s / 9)) % 3];
      // A curved pennant cut into strips so highlights and edges vary.
      function corner(k: number, y: number) {
        return p(
          k * (local ? 0.18 : 0.15),
          5.69 + lift - k * k * 0.00185 - y + 0.06 * Math.sin(k * 0.72),
          -side * (0.045 * k + 0.15 * Math.sin(k * 0.95)),
        );
      }
      for (let k = 0; k < 12; k++) {
        sign(
          ads,
          tile,
          corner(k, local ? 0.92 : 0.77),
          corner(k + 1, local ? 0.92 : 0.77),
          corner(k + 1, 0),
          corner(k, 0),
          side < 0 ? k / 12 : 1 - k / 12,
          side < 0 ? (k + 1) / 12 : 1 - (k + 1) / 12,
        );
      }
    }
}

export function buildVenue(scene: T.Scene, road: Road): void {
  const a = new Batch(),
    ads = new Sheet(),
    atlas = sponsors();
  landscape(scene, road);
  markings(scene, road);
  gantry(scene, road, atlas);
  trackside(scene, road, a, ads);
  tyres(scene, road);
  spectators(scene, road, a, ads);
  paddock(road, a, ads);
  fixtures(road, a, ads);
  const stands = a.finish();
  scene.add(stands);
  ads.finish(scene, atlas, false);
}
