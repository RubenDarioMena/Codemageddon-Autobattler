import * as T from "three";
import { buggy } from "./buggy";
import { buildLand } from "./land";
import { paint, modules, type Setup } from "./setup";
import type { RaceFrame } from "./sim";
import { track } from "./track";

function effects(scene: T.Scene) {
  const particles = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    900,
  );
  const spheres = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshBasicMaterial(),
    60,
  );
  particles.frustumCulled = spheres.frustumCulled = false;
  scene.add(particles, spheres);
  const obj = new T.Object3D(),
    color = new T.Color();
  function emit(
    mesh: T.InstancedMesh,
    c: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
  ) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    obj.position.set(x, y, z);
    obj.scale.set(sx, sy, sz);
    obj.updateMatrix();
    mesh.setMatrixAt(mesh.count, obj.matrix);
    mesh.setColorAt(mesh.count, color.set(c));
    mesh.count++;
  }
  return (f: RaceFrame, t: number, dirt: boolean) => {
    spheres.count = particles.count = 0;
    obj.rotation.set(0, 0, 0);
    for (const e of f.fx) {
      if (e.kind === "tinta")
        emit(spheres, "#b22dff", e.x, e.y, e.z, 1.9, 0.16, 1.9);
      if (e.kind === "cometa") {
        emit(spheres, "#adff44", e.x, e.y + 0.5, e.z, 0.7, 0.7, 0.7);
        emit(spheres, "#ffffff", e.x, e.y + 0.5, e.z, 0.32, 0.84, 0.32);
      }
      if (e.kind === "lazo" || e.kind === "pulso") {
        const a = f.cars[e.from],
          b = f.cars[e.to];
        const mid = new T.Vector3(
          (b.x + a.x) / 2,
          (b.y + a.y) / 2 + 1.3,
          (b.z + a.z) / 2,
        );
        const v = new T.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
        const len = v.length();
        obj.quaternion.setFromUnitVectors(
          new T.Vector3(1, 0, 0),
          v.normalize(),
        );
        emit(
          particles,
          e.kind === "lazo" ? "#19fff7" : "#ff1875",
          mid.x,
          mid.y,
          mid.z,
          len,
          0.11,
          0.11,
        );
        for (let i = 0; i < 5; i++) {
          const p = mid
            .clone()
            .addScaledVector(v, (((i + e.age * 6) % 5) / 5 - 0.5) * len);
          emit(particles, "#fff", p.x, p.y, p.z, 0.3, 0.17, 0.17);
        }
      }
      if (e.kind === "golpe" || e.kind === "salto") {
        const h = e.age;
        for (let i = 1; i <= 20; i++) {
          const r = h * (4 + i * 0.5),
            a = i * 17 + e.x;
          obj.rotation.set(a, h * 8, i);
          const c =
            e.kind === "salto" ? "#ebb576" : i % 2 ? "#fff58e" : "#ff7400";
          emit(
            particles,
            c,
            e.x + r * Math.cos(a),
            e.y + h * (i * 0.6) - 14 * h * h,
            e.z + r * Math.sin(a),
            0.31 - h * 0.5,
            0.057,
            0.068,
          );
        }
      }
    }
    if (t > 0.35)
      for (const [i, p] of f.cars.entries()) {
        if (p.air || p.finished) continue;
        const u = Math.cos(p.yaw),
          w = -Math.sin(p.yaw);
        for (let k = 0; k < (p.boost || dirt || p.slip ? 24 : 5); k++) {
          const a = (k * 0.31 + t * 2.5 + i) % 1,
            b = (k % 2 ? 1 : -1) * (1.36 + Math.sin(k + t) * a);
          const dist = 1.3 + a * 4,
            r = (1 - a) * 0.18;
          obj.rotation.set(t, k, i);
          emit(
            particles,
            p.slip
              ? "#c337fa"
              : dirt
                ? k % 3
                  ? "#e8ac68"
                  : "#ffdd9e"
                : "#c7ced4",
            p.x - u * dist - w * b,
            p.y - 0.38 + a,
            p.z - w * dist + u * b,
            r,
            r,
            r,
          );
        }
      }
    for (const mesh of [particles, spheres]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}

export function raceView(canvas: HTMLCanvasElement, map: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const camera = new T.PerspectiveCamera(55, 1, 0.08, 580);
  let scene = new T.Scene(),
    road = track("asfalto"),
    cars: ReturnType<typeof buggy>[] = [],
    fx: ReturnType<typeof effects>,
    key = "";
  const g = map.getContext("2d")!;
  function load(setup: Setup) {
    const next = setup.race + setup.caos + setup.kit.modulo;
    if (key === next) return;
    key = next;
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    scene = new T.Scene();
    road = track(setup.race);
    buildLand(scene, road);
    cars = paint.map((_, i) =>
      buggy(
        i,
        scene,
        road,
        i ? (setup.caos ? modules[i] : "nada") : setup.kit.modulo,
      ),
    );
    fx = effects(scene);
  }
  function mini(f: RaceFrame) {
    g.clearRect(0, 0, 320, 200);
    g.save();
    g.translate(road.dirt ? 101 : 117, 38);
    g.scale(road.dirt ? 1.22 : 1.46, road.dirt ? 1.22 : 1.46);
    g.beginPath();
    for (let i = 0; i <= road.length; i += 2) {
      const p = road.at(i);
      g.lineTo(p.x, p.z);
    }
    g.closePath();
    g.lineWidth = 13;
    g.strokeStyle = "#101523";
    g.stroke();
    g.lineWidth = 6;
    g.strokeStyle = "#ffffffbd";
    g.stroke();
    g.fillStyle = "white";
    g.fillRect(-1, -9, 3, 18);
    g.fillStyle = "#3affb0";
    g.fillRect(8, 4, 21, 5);
    for (let i = f.cars.length - 1; i >= 0; i--) {
      const p = f.cars[i];
      if (i && p.finished) continue;
      g.beginPath();
      g.arc(p.x, p.z, i ? 5 : 7, 0, Math.PI * 2);
      g.fillStyle = paint[i];
      g.fill();
      g.strokeStyle = i ? "#19182a" : "white";
      g.lineWidth = 2;
      g.stroke();
    }
    g.restore();
  }
  function draw(
    f: RaceFrame,
    t: number,
    mode: number,
    orbit: number,
    zoom: number,
  ) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio, 1.5);
    if (
      canvas.width !== Math.floor(width * dpr) ||
      canvas.height !== Math.floor(height * dpr)
    ) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
    }
    camera.aspect = width / height;
    const me = f.cars[0],
      s = me.s;
    const start = road.at(s - 3),
      end = road.at(s + 8);
    const theta = Math.atan2(end.z - start.z, end.x - start.x);
    const intro = Math.max(0, 1 - t / 2) ** 2;
    const dir =
      theta + orbit + (mode === 1 ? 1.03 : mode === 2 ? 0 : 0.39 * intro);
    const u = Math.cos(dir),
      v = Math.sin(dir);
    const r = (mode === 1 ? 12 : mode === 2 ? 3 : 9.1 - 1.35 * intro) * zoom;
    const h = (mode === 1 ? 5 : mode === 2 ? 34 : 4.5 - 0.45 * intro) * zoom;
    const ahead = mode === 0 ? 5 - intro * 2 : mode === 1 ? 1 : 0;
    const x = me.x - u * r,
      z = me.z - v * r;
    const ground = road.project(s, x, z);
    const y = Math.max(me.y + h, road.height(ground.s, ground.d) + h * 0.8);
    camera.position.set(x, y, z);
    if (mode === 2) camera.up.set(Math.cos(theta), 0, Math.sin(theta));
    else camera.up.set(0, 1, 0);
    camera.lookAt(
      me.x + Math.cos(theta) * ahead,
      me.y + (mode === 2 ? 0 : 0.72 + intro * 0.5),
      me.z + Math.sin(theta) * ahead,
    );
    camera.fov =
      (mode === 2 ? 55 : 53) +
      Math.min(5, f.sensors.velocidad * 0.16) +
      Math.max(0, 1.2 - camera.aspect) * 28;
    camera.updateProjectionMatrix();
    cars.forEach((show, i) => show(f.cars[i], t));
    fx(f, t, road.dirt);
    mini(f);
    renderer.render(scene, camera);
  }
  return { load, draw };
}
