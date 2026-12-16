import * as T from "three";
import type { Road } from "./track";
import type { RaceFrame } from "./sim";
import { FPS } from "./setup";
import { immersion } from "./water";

// A short ribbon follows each rear wheel. Its tread and opacity vary with
// local humidity. In standing water, leave a bright, short-lived wake instead.
export function tyreTrails(scene: T.Scene, road: Road) {
  const history = 2 * FPS,
    capacity = 12 * (history + 1) * 2;
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(capacity * 3), 3);
  const trace = new T.BufferAttribute(new Float32Array(capacity * 4), 4);
  const index = new T.BufferAttribute(new Uint16Array(capacity * 3), 1);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("trace", trace);
  geometry.setIndex(index);
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      vertexShader: `
     attribute vec4 trace;
     varying vec4 v;
     void main(){
       v=trace;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
      fragmentShader: `
     varying vec4 v;
     void main(){
       float x=abs(v.x),t=v.y,age=v.z,water=v.w;
       float offset=sin(t*5.7)*.09+cos(t*13.2)*.08;
       float edge=1.-smoothstep(.63,.97,x+offset);
       float tread=smoothstep(.14,.23,abs(fract(t*5.3-.34*x)-.5));
       float rut=edge*(.115+.19*tread)*(1.-age)*(1.-water);
       float foam=exp(-abs(x-.72+offset)*9.)*max(0.,1.-age*3.3)*water;
       gl_FragColor=vec4(mix(vec3(.026,.014,.008),vec3(.73,.64,.53),water),rut+foam*.52);
       #include <colorspace_fragment>
     }`,
    }),
  );
  mesh.material.forceSinglePass = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  return (frames: RaceFrame[], n: number) => {
    let k = 0,
      count = 0;
    const me = frames[n].cars[0];
    for (let i = 0; i < 6; i++)
      for (const side of [-1, 1]) {
        let join = false;
        for (let j = n; j >= Math.max(0, n - history); j -= 2) {
          const p = frames[j].cars[i];
          if (p.air || p.finished || Math.abs(p.s - me.s) > 47) {
            join = false;
            continue;
          }
          const a = road.at(p.s),
            cos = Math.cos(p.yaw),
            sin = -Math.sin(p.yaw);
          const u = cos * a.u + sin * a.v,
            v = sin * a.u - cos * a.v;
          const dx = -1.21,
            dz = side * 1.37;
          const s = p.s + dx * u - dz * v,
            d = p.d + dx * v + dz * u;
          const water = immersion(road.depth(s, d));
          const age = (n - j) / history;
          if (age > 0.33 && water > 0.97) {
            join = false;
            continue;
          }
          for (const sign of [-1, 1]) {
            const w = sign * (0.35 + water * (0.1 + age * 1.74));
            const y = road.height(s - w * v, d + w * u);
            pos.setXYZ(
              k,
              p.x + dx * cos - (dz + w) * sin,
              y + 0.018,
              p.z + dx * sin + (dz + w) * cos,
            );
            trace.setXYZW(k++, sign, p.spin * 0.55, age, water);
          }
          if (join) {
            index.setXYZ(count, k - 4, k - 3, k - 2);
            index.setXYZ(count + 3, k - 2, k - 3, k - 1);
            count += 6;
          }
          join = true;
        }
      }
    geometry.setDrawRange(0, count);
    index.needsUpdate = pos.needsUpdate = trace.needsUpdate = true;
  };
}
