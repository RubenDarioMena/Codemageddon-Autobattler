import * as T from "three";
import { FPS } from "./setup";
import type { RaceFrame } from "./sim";
import type { Road } from "./track";
import { immersion } from "./water";
import { seed } from "./mesh";

// Replay the last fraction of a second from the simulation. No state is
// carried from the preceding draw, which also makes slow motion and seeking
// deterministic. Emit only from a tyre actually touching mud or water.
export function wheelSpray(scene: T.Scene, road: Road) {
  const max = 7200,
    points = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(max * 3), 3);
  const color = new T.BufferAttribute(new Float32Array(max * 4), 4);
  const size = new T.BufferAttribute(new Float32Array(max), 1);
  points.setAttribute("position", position);
  points.setAttribute("tint", color);
  points.setAttribute("size", size);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { pixels: { value: 1 } },
    vertexShader: `
      attribute vec4 tint;
      attribute float size;
      uniform float pixels;
      varying vec4 vColor;
      void main() {
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(pixels*size/max(.05,-eye.z),1.,116.);
        vColor=tint;
      }`,
    fragmentShader: `
      varying vec4 vColor;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float r=dot(d,d);
        if(r>.25)discard;
        float a=1.-smoothstep(.012,.25,r);
        gl_FragColor=vec4(vColor.rgb,vColor.a*a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Points(points, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  return (frames: RaceFrame[], n: number, pixels: number) => {
    let count = 0;
    material.uniforms.pixels.value = pixels;
    const me = frames[n].cars[0];
    for (let frame = n; frame >= Math.max(n - 36, 1); frame--) {
      const age = (n - frame) / FPS;
      for (const [id, p] of frames[frame].cars.entries()) {
        if (p.air || p.finished || Math.abs(p.s - me.s) > 58) continue;
        const prev = frames[frame - 1].cars[id];
        const speed = Math.min(
          30,
          Math.hypot(p.x - prev.x, p.z - prev.z) * FPS,
        );
        if (speed < 2.6) continue;
        const u = Math.cos(p.yaw),
          v = -Math.sin(p.yaw);
        const a = road.at(p.s),
          du = u * a.u + v * a.v,
          dv = v * a.u - u * a.v;
        const rand = seed((frame * 317 + id * 859) * 111);
        for (const x of [-1.21, 1.21])
          for (const z of [-1.37, 1.37]) {
            const rear = x < 0,
              side = Math.sign(z);
            const s = p.s + x * du - z * dv,
              d = p.d + z * du + x * dv;
            const water = immersion(road.depth(s, d));
            if (!rear && water <= 0.03) continue;
            const y0 = road.height(s, d) + 0.08;
            const power = Math.min(1.25, speed / 18);
            const jet = (rear ? 0.5 : 0.1) * power + water * power;
            const num = 1 + Math.floor((rear ? 2 : 0) + jet * 6);
            for (let k = 0; k < num && count < max; k++) {
              const mist = k === 0,
                clear = water > 0.05 && k % 4 !== 3;
              const t = age + rand() / FPS;
              const radius = mist
                ? 0.17 + 0.76 * t
                : 0.026 + rand() ** 3 * 0.085;
              const lift = (0.85 + rand() * (mist ? 2.8 : 5.5)) * jet;
              const y = y0 + lift * t - (mist ? 5 : 10.5) * t * t;
              if (y < y0 - 0.04) continue;
              const back =
                x -
                0.12 +
                (rand() - 0.5) * 0.34 -
                speed * (rand() * 0.36 + 0.02) * t;
              const wide =
                z +
                side * ((rand() - 0.3) * 0.49 + jet * (rand() * 4.3 + 0.5) * t);
              position.setXYZ(
                count,
                p.x + u * back - v * wide,
                y,
                p.z + v * back + u * wide,
              );
              const lum = clear ? 0.24 + rand() * 0.63 : 0.026 + rand() * 0.111;
              const alpha =
                (mist ? 0.23 : 0.9) * (1 - t / 0.63) * Math.min(1, power);
              color.setXYZW(
                count,
                lum,
                lum * (clear ? 0.94 : 0.54),
                lum * (clear ? 0.89 : 0.3),
                alpha,
              );
              size.setX(count++, radius);
            }
          }
      }
    }
    points.setDrawRange(0, count);
    for (const attr of [size, color, position]) {
      attr.clearUpdateRanges();
      if (count) attr.addUpdateRange(0, count * attr.itemSize);
      attr.needsUpdate = true;
    }
  };
}
