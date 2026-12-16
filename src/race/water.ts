// Each basin in metres along the lap: centreline distance, lateral offset,
// half length, half width and skew. A positive offset is on the right.
const hollows = [
  [-17.4, -2.35, 4.9, 2.15, 0.08],
  [-15.5, 0.12, 3.6, 1.18, -0.26],
  [-12.3, 4.2, 3.3, 1.6, -0.31],
  [-7.7, -0.6, 2.65, 1.44, 0.08],
  [-4, -5.2, 3.7, 1.34, 0.23],
  [5.6, 1.3, 3.5, 1.5, -0.13],
  [11, -2.1, 6.4, 2.68, -0.22],
  [14.8, 0.05, 4.1, 1.62, 0.12],
  [25, 2.5, 3.9, 2.2, -0.3],
  [27.5, -6.4, 3.2, 1, -0.15],
  [56.7, -0.4, 4.5, 3.7, 0.29],
  [58, -4, 3, 1.6, -0.23],
  [79, 4.6, 2.5, 2.2, -0.25],
  [113, 3.3, 6.1, 2.8, -0.12],
  [118, -0.65, 5.8, 2.33, -0.24],
  [121, -4.8, 3.7, 1.3, 0.15],
  [172, -3.5, 3.3, 1.95, -0.32],
  [182, 2.2, 7.8, 3.7, 0.2],
  [186, -1.8, 4.1, 1.95, -0.45],
  [194, -5.5, 2, 1.34, 0.01],
  [218.4, -2.2, 5.4, 3.3, 0.25],
  [222, 2.4, 3.3, 2, 0.4],
  [253.5, 0.2, 5, 2.3, -0.43],
  [258, -4.2, 3.2, 1.7, 0.02],
  [299, -4.2, 6, 2.5, -0.15],
  [305.5, 2.55, 6.3, 3.15, -0.3],
  [331.2, 1, 2.05, 2.3, 0.25],
  [355.2, 5, 3.5, 1.2, -0.05],
  [364.2, -1, 8.8, 3.95, -0.22],
  [367, 4, 5.6, 1.74, -0.05],
  [373, -5.8, 2.45, 1.25, -0.13],
  [411.8, 2.2, 4.3, 2.42, -0.35],
  [421, -2.1, 5.8, 2.2, 0.27],
  [454, -0.3, 4, 2.23, 0.18],
  [483, 4.3, 5.7, 2.25, -0.28],
  [496, 0.3, 6.45, 3.46, 0.44],
  [497, -4.5, 4.2, 1.81, -0.19],
  [521.3, -3.1, 6.1, 2.7, 0.26],
  [535, 2.1, 5.1, 3.25, -0.27],
];
function smooth(t: number) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}
export const wetGrip = 0.81;
export const poolGrip = 0.28;
export function rainField(
  length: number,
  terrain: (s: number, d?: number) => number,
) {
  // Bucket by metre to avoid testing every pool on each wheel tick.
  const basins = hollows.map(([s, d, a, b, tilt]) => ({
    s: s < 0 ? s + length : s,
    d,
    a,
    b,
    tilt,
    y: s >= -24 && s <= 17 ? 0 : terrain(s, d),
  }));
  const rows = Array.from({ length: Math.ceil(length) }, (_, i) =>
    basins.filter((p) => Math.abs(i - p.s) < p.a * 1.55 + 2),
  );
  function depth(k: number, d: number) {
    let result = -1;
    const row = rows[Math.floor(k)];
    if (!row?.length) return result;
    for (const p of row) {
      const ds = k - p.s,
        x = ds / p.a,
        z = (d - p.d - ds * p.tilt) / p.b;
      result = Math.max(result, 1 - x * x - z * z);
    }
    if (result <= -0.55) return result;
    const { sin } = Math;
    return (
      result +
      0.139 * sin(1.6 * k + d * 2 + 0.7 * sin(k * 2.1)) +
      0.087 * sin(4.2 * d - k * 3.4) +
      0.054 * sin(k * 6.8 + d * 6.95)
    );
  }
  function height(k: number, d: number) {
    const dampening = smooth((0.05 - depth(k, d)) / 0.76);
    const t = (k / length) * Math.PI * 2;
    const uneven =
      0.047 * Math.sin(21 * t) * Math.sin(d * 0.65) +
      0.022 * Math.sin(38 * t) +
      0.008 * Math.sin(67 * t + d);
    return (
      terrain(k, d) + dampening * uneven * smooth(Math.min(k, length - k) / 5)
    );
  }
  return { depth, height, basins };
}
export function immersion(depth: number) {
  return smooth((depth + 0.04) / 0.52);
}
