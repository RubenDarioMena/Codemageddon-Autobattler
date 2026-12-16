import * as T from "three";
import type { XYZ } from "./mesh";
import type { Road } from "./track";

export const white = new T.Color(1, 1, 1);
export const fade = (x: number) => T.MathUtils.smoothstep(x, 0, 1);

export function place(road: Road, s: number, d: number, h = 0): XYZ {
  const p = road.at(s, d);
  return [p.x, p.y + h, p.z];
}

// One indexed mesh per material, including all instances of each atlas tile.
export class Sheet {
  pos: number[] = [];
  uv: number[] = [];
  colors: number[] = [];
  indices: number[] = [];

  vertex(p: XYZ, u: number, v: number, c = white) {
    this.pos.push(...p);
    this.uv.push(u, v);
    this.colors.push(c.r, c.g, c.b);
    return this.pos.length / 3 - 1;
  }
  panel(
    a: XYZ,
    b: XYZ,
    c: XYZ,
    d: XYZ,
    u = 0,
    v = 0,
    r = 1,
    t = 1,
    color = white,
  ) {
    const i = this.vertex(a, u, v, color);
    this.vertex(b, r, v, color);
    this.vertex(c, r, t, color);
    this.vertex(d, u, t, color);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  finish(scene: T.Scene, map: T.Texture | null, lit = true, cutout = 0) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.indices);
    if (lit) geo.computeVertexNormals();
    const props = {
      map,
      vertexColors: true,
      side: T.DoubleSide,
      alphaTest: cutout,
    };
    const mesh = new T.Mesh(
      geo,
      lit ? new T.MeshLambertMaterial(props) : new T.MeshBasicMaterial(props),
    );
    scene.add(mesh);
    return mesh;
  }
}
