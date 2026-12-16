import * as T from "three";
import { rotation, seed, type XYZ } from "./mesh";
import { rubber, type Rect } from "./buggyPaint";

export const sides = [-1, 1],
  black = "#222323",
  ink = "#101113",
  steel = "#a6a4a0",
  graphite = "#494c50",
  alloy = "#dddcd2";
const tau = Math.PI * 2;
const box = new T.BoxGeometry();
const cylinders = new Map<number, T.CylinderGeometry>();
const axis = new T.Vector3(0, 1, 0);
const origin: XYZ = [0, 0, 0];
const unit: XYZ = [1, 1, 1];

// Keep indexed normals on all round parts. Merge into a single buffer for
// each articulated assembly, including the parts which use a texture atlas.
export class Parts {
  positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private uv: number[] = [];
  private index: number[] = [];
  add(
    shape: T.BufferGeometry,
    color: string,
    center: XYZ = origin,
    scale: XYZ = unit,
    q = rotation(),
    useUV = false,
    gain = 1,
  ) {
    const offset = this.positions.length / 3;
    const p = new T.Vector3(),
      c = new T.Color(color).multiplyScalar(gain);
    const { position, normal, uv } = shape.attributes;
    for (let j = 0; j < position.count; j++) {
      p.fromBufferAttribute(position, j);
      p.set(p.x * scale[0], p.y * scale[1], p.z * scale[2]).applyQuaternion(q);
      this.positions.push(p.x + center[0], p.y + center[1], p.z + center[2]);
      p.fromBufferAttribute(normal, j);
      p.set(p.x / scale[0], p.y / scale[1], p.z / scale[2])
        .normalize()
        .applyQuaternion(q);
      this.normals.push(p.x, p.y, p.z);
      this.colors.push(c.r, c.g, c.b);
      if (useUV) this.uv.push(uv.getX(j), uv.getY(j));
      else this.uv.push(0.945, 0.095);
    }
    const index = shape.index;
    if (index) for (const j of index.array) this.index.push(j + offset);
    else for (let j = 0; j < position.count; j++) this.index.push(j + offset);
  }
  box(color: string, center: XYZ, size: XYZ, yaw = 0, z = 0, x = 0, gain = 1) {
    this.add(box, color, center, size, rotation(yaw, z, x), false, gain);
  }
  tube(color: string, a: XYZ, b: XYZ, r: number, n = 8) {
    const start = new T.Vector3(...a),
      vector = new T.Vector3(...b).sub(start);
    const mid = start.addScaledVector(vector, 0.5).toArray(),
      length = vector.length();
    let shape = cylinders.get(n);
    if (!shape) cylinders.set(n, (shape = new T.CylinderGeometry(1, 1, 1, n)));
    this.add(
      shape,
      color,
      mid,
      [r, length, r],
      new T.Quaternion().setFromUnitVectors(axis, vector.normalize()),
    );
  }
  // Quad order runs clockwise from top left as seen from the outside.
  quad(color: string, a: XYZ, b: XYZ, c: XYZ, d: XYZ, rect?: Rect) {
    const n = new T.Vector3(...d)
      .sub(new T.Vector3(...a))
      .cross(new T.Vector3(...b).sub(new T.Vector3(...a)))
      .normalize();
    const start = this.positions.length / 3;
    const tint = new T.Color(color);
    for (const p of [a, b, c, d]) {
      this.positions.push(...p);
      this.colors.push(tint.r, tint.g, tint.b);
      this.normals.push(n.x, n.y, n.z);
    }
    if (rect) {
      const [x, y, w, h] = rect;
      const u = (x + 2) / 1024,
        v = 1 - (y + 2) / 736,
        U = (x + w - 2) / 1024,
        V = 1 - (y + h - 2) / 736;
      this.uv.push(u, v, U, v, U, V, u, V);
    } else this.uv.push(0.945, 0.095, 0.945, 0.095, 0.945, 0.095, 0.945, 0.095);
    this.index.push(
      start,
      start + 3,
      start + 1,
      start + 1,
      start + 3,
      start + 2,
    );
  }
  finish(roughness: number, metalness: number, map: T.Texture | null = null) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.normals, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    if (map) g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.index);
    const mesh = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness,
        metalness,
        map,
        envMapIntensity: 0.68,
      }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

const tires = new WeakMap<T.Group, T.Texture>();
export function wheels(
  scene: T.Group,
  color: string,
  dirt: boolean,
  i: number,
  close = true,
) {
  const parts = new Parts(),
    random = seed(730 + i);
  // Rounded tyre shoulder and raised moulded lip. Outside is +Z.
  function lathe(c: string, points: [number, number][], sidewall = 0) {
    const g = new T.LatheGeometry(
      points.map(([x, y]) => new T.Vector2(x, y)),
      close ? 32 : 14,
    );
    g.rotateX(Math.PI / 2);
    const { position, uv } = g.attributes;
    if (sidewall)
      for (let j = 0; j < uv.count; j++) {
        uv.setXY(
          j,
          0.25 + position.getX(j) * 0.428 * sidewall,
          0.5 + position.getY(j) * 0.856,
        );
      }
    parts.add(g, c, origin, unit, rotation(), !!sidewall);
  }
  const radius = close ? 0.545 : 0.58;
  // Split at the equator so the logos read correctly on the inboard face.
  lathe(
    "#e0dedb",
    [
      [0.245, -0.234],
      [0.42, -0.272],
      [0.509, -0.239],
      [radius, -0.156],
      [radius, 0],
    ],
    -1,
  );
  lathe(
    "#e0dedb",
    [
      [radius, 0],
      [radius, 0.156],
      [0.509, 0.239],
      [0.435, 0.294],
      [0.345, 0.303],
      [0.286, 0.283],
      [0.258, 0.27],
    ],
    1,
  );
  if (close) {
    // Offset open tread blocks across three lanes. Sample the dirt elsewhere
    // on the atlas for each lug to break up the repeat pattern when in motion.
    const lug = box.clone();
    const pos = lug.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const y = pos.getY(j),
        z = pos.getZ(j);
      if (pos.getX(j) > 0) pos.setXYZ(j, 0.5, 0.765 * y, 0.855 * z);
    }
    lug.computeVertexNormals();
    for (let j = 0; j < 22; j++) {
      for (const side of [-1, 0, 1]) {
        const angle = (tau * (j + 0.25 * side + 0.12 * (j % 2))) / 22;
        const x = side ? 0.517 : 0.542,
          slant = side === 0 ? (j % 2 ? 1 : -1) * 0.36 : side * 0.23;
        const u = 0.515 + random() * 0.3,
          v = 0.23 + random() * 0.57;
        const uv = lug.attributes.uv;
        for (let k = 0; k < uv.count; k++) {
          uv.setXY(
            k,
            u + box.attributes.uv.getX(k) * 0.126,
            v + box.attributes.uv.getY(k) * 0.192,
          );
        }
        const shade = j % 2 && dirt ? "#faf8f5" : "#ede9e0";
        const q = rotation(0, angle, slant).multiply(rotation(-side * 0.47));
        parts.add(
          lug,
          shade,
          [x * Math.cos(angle), x * Math.sin(angle), side * 0.175],
          [side ? 0.098 : 0.09, side ? 0.138 : 0.135, side ? 0.22 : 0.17],
          q,
          true,
        );
      }
    }
  }
  lathe(black, [
    [0.216, 0.202],
    [0.209, -0.238],
    [0.264, -0.242],
    [0.281, 0.23],
    [0.278, 0.287],
    [0.23, 0.298],
  ]);
  lathe(color, [
    [0.283, 0.283],
    [0.282, 0.304],
    [0.234, 0.305],
    [0.225, 0.287],
  ]);
  if (close)
    lathe(steel, [
      [0.284, 0.281],
      [0.287, 0.296],
      [0.282, 0.302],
    ]);
  parts.tube(graphite, [0, 0, -0.222], [0, 0, 0.155], 0.215, 20);
  parts.tube(ink, [0, 0, 0.152], [0, 0, 0.163], 0.181, 16);
  const spokes = 6 + (i % 3);
  for (let j = 0; j < spokes; j++) {
    const t = (tau * j) / spokes;
    parts.add(
      box,
      i % 2 ? steel : "#797774",
      [0.142 * Math.cos(t), 0.142 * Math.sin(t), 0.231],
      [0.192, 0.049, 0.046],
      rotation(0, t).multiply(rotation(-0.31)),
    );
  }
  parts.tube(black, [0, 0, 0.158], [0, 0, 0.258], 0.106, 12);
  parts.tube(steel, [0, 0, 0.258], [0, 0, 0.27], 0.063, 8);
  parts.tube(graphite, [0, 0, 0.27], [0, 0, 0.306], 0.041, 6);
  if (close)
    for (let j = 0; j < 12; j++) {
      const t = (tau * j) / 12;
      const x = Math.cos(t),
        y = Math.sin(t);
      parts.tube(
        steel,
        [0.258 * x, 0.258 * y, 0.304],
        [0.258 * x, 0.258 * y, 0.315],
        0.012,
        5,
      );
      if (j % 2)
        parts.box(
          alloy,
          [0.084 * x, 0.084 * y, 0.261],
          [0.019, 0.019, 0.023],
          0,
          t,
        );
    }
  let atlas = tires.get(scene);
  if (!atlas) tires.set(scene, (atlas = rubber(dirt)));
  const m = parts.finish(0.74, 0.1, atlas);
  const set = new T.InstancedMesh(m.geometry, m.material, 4);
  set.castShadow = set.receiveShadow = true;
  set.boundingSphere = new T.Sphere(new T.Vector3(), 3.25);
  return set;
}
