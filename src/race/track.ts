import { rainField, immersion, wetGrip, poolGrip } from "./water";
// Coordinates in metres. s follows the racing line. Positive d is to the right.
export type TrackID = "asfalto" | "tierra";
export const width = 9;
const paths = {
  asfalto: [
    [0, 0],
    [65, 0],
    [100, 8],
    [115, 43],
    [88, 66],
    [43, 57],
    [6, 77],
    [-42, 76],
    [-64, 46],
    [-52, 12],
  ],
  tierra: [
    [0, 0],
    [55, 0],
    [104, -8],
    [143, 14],
    [145, 58],
    [114, 92],
    [61, 78],
    [33, 100],
    [-3, 115],
    [-52, 98],
    [-57, 54],
    [-44, 12],
  ],
};
const mod = (s: number, n: number) => ((s % n) + n) % n;
export function track(id: TrackID) {
  const dirt = id === "tierra",
    points = paths[id],
    count = points.length;
  function spline(t: number, axis: number) {
    const i = Math.floor(t),
      f = t - i,
      p = (j: number) => points[mod(i + j, count)][axis];
    const a = p(-1),
      b = p(0),
      c = p(1),
      d = p(2);
    return (
      b +
      f *
        0.5 *
        (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    );
  }
  const path = [{ x: spline(0, 0), z: spline(0, 1), s: 0 }];
  for (let i = 1; i <= count * 150; i++) {
    const x = spline(i / 150, 0),
      z = spline(i / 150, 1),
      p = path.at(-1)!;
    path.push({ x, z, s: p.s + Math.hypot(x - p.x, z - p.z) });
  }
  const length = path.at(-1)!.s;
  const wrap = (s: number) => mod(s, length);
  // Water seeks a level surface. Blend between terraces, keeping the
  // depressions horizontal and the take-offs clear of standing water.
  const profile = [
    [0, 33, 0],
    [51, 63, 1.05],
    [75, 82, 1.65],
    [104, 127, 2.4],
    [168, 197, 0.15],
    [211, 226, 0.72],
    [247, 263, 2.14],
    [292, 314, 2.02],
    [328, 334, 0.92],
    [349, 378, 0.15],
    [406, 429, 1.3],
    [449, 458, 1.96],
    [475, 505, 2.53],
    [513, 541, 0.32],
    [543, length, 0],
  ];
  const hills = [
    [42, 9, 2.47],
    [69, 6, 0.72],
    [92, 10, 2.45],
    [149, 19, 3.3],
    [204, 7, 1.08],
    [236, 10, 2.24],
    [277, 13, 2.42],
    [322, 6, 1.1],
    [341, 7, 1.44],
    [392, 14, 3.24],
    [440, 9, 2.01],
    [467, 9, 1.65],
  ];
  function terrain(k: number) {
    let h = 0;
    for (let i = 0; i < profile.length; i++) {
      const [a, b, y] = profile[i];
      if (k <= b) {
        if (k >= a) h = y;
        else {
          const [, prev, z] = profile[i - 1],
            t = (k - prev) / (a - prev);
          h = z + (y - z) * t * t * (3 - 2 * t);
        }
        break;
      }
    }
    for (const [center, rise, top] of hills) {
      const x = (k - center) / rise;
      if (Math.abs(x) < 1) return h + top * (1 - x * x) ** 2;
    }
    return h;
  }
  const rain = dirt ? rainField(length, terrain) : undefined;
  function height(s: number, d = 0) {
    return rain ? rain.height(wrap(s), d) : 0;
  }
  function depth(s: number, d = 0) {
    return rain ? rain.depth(wrap(s), d) : -1;
  }
  // Project both axles into road coordinates. The grip model measures how
  // much of the four contact patches is submerged, even in a broadside skid.
  function surface(s: number, d: number, yaw: number) {
    if (!rain) return { water: 0, grip: 1, bias: 0 };
    const p = at(s),
      angle = yaw + Math.atan2(p.v, p.u);
    const u = Math.cos(angle),
      v = -Math.sin(angle);
    const sample = (x: number, z: number) =>
      immersion(depth(s + x * u - z * v, d + x * v + z * u));
    const left = sample(1.21, -1.37) + sample(-1.21, -1.37);
    const right = sample(1.21, 1.37) + sample(-1.21, 1.37);
    const water = (left + right) * 0.25;
    return {
      water,
      grip: wetGrip + (poolGrip - wetGrip) * water,
      bias: (left - right) * 0.5,
    };
  }
  function at(s: number, d = 0) {
    const pos = wrap(s);
    let lo = 0,
      hi = path.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (path[m].s > pos) hi = m;
      else lo = m;
    }
    const a = path[lo],
      b = path[hi],
      u = (b.x - a.x) / (b.s - a.s),
      v = (b.z - a.z) / (b.s - a.s);
    return {
      x: a.x + u * (pos - a.s) - v * d,
      z: a.z + v * (pos - a.s) + u * d,
      y: height(s, d),
      u,
      v,
    };
  }
  // Project a small displacement on the local tangent, including the offset on curves.
  function project(s: number, x: number, z: number) {
    for (let i = 0; i < 4; i++) {
      const p = at(s);
      s += (x - p.x) * p.u + (z - p.z) * p.v;
    }
    const p = at(s);
    return { s, d: (z - p.z) * p.u - (x - p.x) * p.v };
  }
  return { id, dirt, length, at, height, wrap, project, depth, surface, rain };
}
export type Road = ReturnType<typeof track>;
