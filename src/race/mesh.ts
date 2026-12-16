import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export type XYZ = [number, number, number];
export function texture(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d", { willReadFrequently: true })!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function seed(initial: number) {
  let n = initial;
  return () => {
    n = (1664525 * n + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
const unitBox = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(1, 1, 1, 10);
const up = new T.Vector3(0, 1, 0);
export const rotation = (yaw = 0, z = 0, x = 0) =>
  new T.Quaternion().setFromEuler(new T.Euler(x, yaw, z, "YZX"));
// Bake solid parts into one mesh per articulated assembly.
export class Batch {
  parts: T.BufferGeometry[] = [];
  add(
    template: T.BufferGeometry,
    color: string,
    pos: XYZ,
    scale: XYZ = [1, 1, 1],
    q = rotation(),
  ) {
    const g = template.index ? template.toNonIndexed() : template.clone();
    g.scale(...scale);
    g.applyQuaternion(q);
    g.translate(...pos);
    g.deleteAttribute("uv");
    const values = new Float32Array(g.attributes.position.count * 3),
      c = new T.Color(color);
    for (let k = 0; k < values.length; k += 3) c.toArray(values, k);
    g.setAttribute("color", new T.BufferAttribute(values, 3));
    this.parts.push(g);
  }
  box(color: string, pos: XYZ, size: XYZ, yaw = 0, z = 0, x = 0) {
    this.add(unitBox, color, pos, size, rotation(yaw, z, x));
  }
  tube(color: string, a: XYZ, b: XYZ, r: number) {
    const start = new T.Vector3(...a),
      dir = new T.Vector3(...b).sub(start);
    this.add(
      cylinder,
      color,
      start.addScaledVector(dir, 0.5).toArray(),
      [r, dir.length(), r],
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    );
  }
  finish() {
    const mesh = new T.Mesh(
      mergeGeometries(this.parts),
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.72,
        metalness: 0.14,
      }),
    );
    this.parts.length = 0;
    return mesh;
  }
}
