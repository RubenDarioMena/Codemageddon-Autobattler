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
  const hills = [
    [42, 10, 4.4],
    [69, 7, 1.5],
    [92, 12, 5.5],
    [149, 25, 6],
    [204, 9, 3],
    [236, 11, 4.6],
    [277, 14, 4],
    [322, 7, 2.2],
    [341, 8, 2.5],
    [392, 18, 7],
    [440, 9, 3.8],
    [467, 10, 3],
  ];
  function height(s: number, d = 0) {
    if (!dirt) return 0;
    const k = wrap(s);
    let y = 0;
    for (const [mid, r, h] of hills) {
      const x = (k - mid) / r;
      if (Math.abs(x) < 1) y += h * (1 - x * x) ** 2;
    }
    const a = (k / length) * Math.PI * 2;
    return (
      y +
      2.6 * (1 - Math.cos(3 * a)) +
      0.23 * Math.sin(23 * a) * Math.sin(d * 0.45) +
      0.18 * Math.sin(39 * a)
    );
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
  return { id, dirt, length, at, height, wrap, project };
}
export type Road = ReturnType<typeof track>;
