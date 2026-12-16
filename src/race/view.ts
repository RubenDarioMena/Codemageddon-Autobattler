import { tyreTrails } from "./trails";
import { lens } from "./lens";
import * as T from "three";
import { wheelSpray } from "./spray";
import { wetTrack } from "./wetTrack";
import { buildVenue } from "./venue";
import { buggy } from "./buggy";
import { buildAsphalt } from "./land";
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
          0.044,
          0.044,
        );
        for (let i = 0; i < 5; i++) {
          const p = mid
            .clone()
            .addScaledVector(v, (((i + e.age * 6) % 5) / 5 - 0.5) * len);
          emit(particles, "#fff", p.x, p.y, p.z, 0.17, 0.069, 0.069);
        }
      }
      if (e.kind === "golpe" || e.kind === "salto") {
        const h = e.age;
        for (let i = 1; i <= 30; i++) {
          const r = h * (2.4 + i * 0.29),
            a = i * 17 + e.x;
          obj.quaternion.setFromUnitVectors(
            new T.Vector3(1, 0, 0),
            new T.Vector3(
              Math.cos(a),
              i * 0.05 - 3 * h,
              Math.sin(a),
            ).normalize(),
          );
          const c =
            e.kind === "salto"
              ? dirt
                ? "#71503c"
                : "#ebb576"
              : i % 2
                ? "#fff58e"
                : "#ff7400";
          emit(
            particles,
            c,
            e.x + r * Math.cos(a),
            e.y + h * (i * 0.3) - 15 * h * h,
            e.z + r * Math.sin(a),
            0.24 - h * 0.42,
            0.014,
            0.015,
          );
        }
      }
    }
    if (!dirt && t > 0.35)
      for (const [i, p] of f.cars.entries()) {
        if (p.air || p.finished) continue;
        const u = Math.cos(p.yaw),
          w = -Math.sin(p.yaw);
        for (let k = 0; k < (p.boost || p.slip ? 24 : 5); k++) {
          const a = (k * 0.31 + t * 2.5 + i) % 1,
            b = (k % 2 ? 1 : -1) * (1.36 + Math.sin(k + t) * a);
          const dist = 1.3 + a * 4,
            r = (1 - a) * 0.18;
          obj.rotation.set(t, k, i);
          emit(
            particles,
            p.slip ? "#c337fa" : "#c7ced4",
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

export function raceView(
  canvas: HTMLCanvasElement,
  map: HTMLCanvasElement,
  redraw: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const film = lens(renderer);
  renderer.shadowMap.type = T.PCFShadowMap;
  let wet: ReturnType<typeof wetTrack> | undefined;
  let marks: ReturnType<typeof tyreTrails> | undefined;
  let spray: ReturnType<typeof wheelSpray> | undefined;
  let lowRes = false,
    lag = 0,
    verySlow = 0;
  const camera = new T.PerspectiveCamera(55, 1, 0.08, 580);
  let scene = new T.Scene(),
    road = track("asfalto"),
    cars: ReturnType<typeof buggy>[] = [],
    fx: ReturnType<typeof effects>,
    key = "";
  const g = map.getContext("2d")!;
  let fleet = new T.Group();
  function load(setup: Setup) {
    const next = setup.race + setup.caos + setup.kit.modulo;
    if (key === next) return;
    key = next;
    const rebuild = !cars.length || road.id !== setup.race;
    const discard = rebuild ? scene : fleet;
    discard.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        for (const mat of Array.isArray(o.material)
          ? o.material
          : [o.material]) {
          for (const val of Object.values(mat))
            if (val instanceof T.Texture) val.dispose();
          mat.dispose();
        }
      }
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    scene.remove(fleet);
    if (rebuild) {
      wet?.dispose();
      wet = undefined;
      spray = undefined;
      scene = new T.Scene();
      road = track(setup.race);
      renderer.shadowMap.enabled = road.dirt;
      if (road.dirt) {
        wet = wetTrack(scene, road, redraw);
        buildVenue(scene, road);
        marks = tyreTrails(scene, road);
        spray = wheelSpray(scene, road);
      } else {
        marks = undefined;
        buildAsphalt(scene, road);
      }
      fx = effects(scene);
    }
    fleet = new T.Group();
    scene.add(fleet);
    cars = paint.map((_, i) =>
      buggy(
        i,
        fleet,
        road,
        i ? (setup.caos ? modules[i] : "nada") : setup.kit.modulo,
      ),
    );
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
    if (road.rain) {
      g.fillStyle = "#6dcafc";
      for (const b of road.rain.basins) {
        const p = road.at(b.s, b.d * 0.4);
        g.beginPath();
        g.ellipse(
          p.x,
          p.z,
          b.a * 0.68,
          2.4,
          Math.atan2(p.v, p.u),
          0,
          Math.PI * 2,
        );
        g.fill();
      }
    }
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
    frames: RaceFrame[],
    n: number,
    playing: boolean,
    dt: number,
  ) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    // Full detail for paused views. Sustained slow playback drops
    // render resolution, without affecting fixed-step simulation or time.
    if (playing && !lowRes) {
      lag = dt > 54 ? lag + 1 : Math.max(0, lag - 1);
      lowRes = lag >= 5;
    }
    if (playing && verySlow < 2) verySlow = dt > 175 ? verySlow + 1 : 0;
    const economy = playing && verySlow >= 2;
    const budget = economy ? 280000 : playing && lowRes ? 640000 : 2400000;
    const dpr = Math.min(
      devicePixelRatio,
      1.5,
      Math.sqrt(budget / (width * height)),
    );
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
    const intro = mode === 0 ? 1 - T.MathUtils.smoothstep(t, 0.15, 3.6) : 0;
    const dir =
      theta +
      orbit +
      (mode === 3
        ? Math.PI + 0.44
        : mode === 1
          ? -1.12
          : mode === 2
            ? 0
            : -(
                0.81 -
                0.34 * T.MathUtils.smoothstep(1.5 - camera.aspect, 0, 0.92)
              ) * intro);
    const u = Math.cos(dir),
      v = Math.sin(dir);
    const r =
      (mode === 3
        ? 8.5
        : mode === 1
          ? 8.4
          : mode === 2
            ? 3
            : 8.8 - 1.15 * intro) * zoom;
    const h =
      (mode === 3
        ? 1.65
        : mode === 1
          ? 2.85
          : mode === 2
            ? 34
            : 3.62 - 1.38 * intro) * zoom;
    const ahead =
      mode === 0
        ? 4.6 -
          intro *
            (2.78 + 1.3 * T.MathUtils.smoothstep(1.5 - camera.aspect, 0, 0.96))
        : mode === 1
          ? 0.5
          : mode === 3
            ? -0.86
            : 0;
    let x = me.x - u * r,
      z = me.z - v * r;
    if (road.dirt && mode !== 2) {
      const local = road.project(s, x, z);
      if (Math.abs(local.d) > 8.38) {
        const margin = Math.sign(local.d) * 8.38;
        const minS = Math.sqrt(
          Math.max(0, Math.min(6.8, r) ** 2 - (margin - me.d) ** 2),
        );
        const shift = local.s - s;
        const safe = road.at(
          s + Math.sign(shift || -1) * Math.max(Math.abs(shift), minS),
          margin,
        );
        x = safe.x;
        z = safe.z;
      }
    }
    const ground = road.project(s, x, z);
    // Keep Kiro visible in bumper-to-bumper shots. Sample both sides of
    // the replay instant so passing cars lift the lens without an abrupt cut.
    let lift = 0;
    if (mode === 3 || mode === 1) {
      const dx = x - me.x,
        dz = z - me.z,
        length = Math.hypot(dx, dz) || 1;
      for (let k = -24; k <= 24; k += 4) {
        const group =
          frames[Math.max(0, Math.min(frames.length - 1, n + k))].cars;
        const subject = group[0];
        for (const other of group.slice(1)) {
          if (other.finished) continue;
          const a = other.x - subject.x,
            b = other.z - subject.z;
          const along = (a * dx + b * dz) / length;
          const side = Math.abs(a * dz - b * dx) / length;
          const risk =
            T.MathUtils.smoothstep(along, 0, 2.1) *
            (1 - T.MathUtils.smoothstep(along, length - 0.35, length + 2.5)) *
            (1 - T.MathUtils.smoothstep(side, 0.8, 3.45)) *
            (1 - T.MathUtils.smoothstep(Math.abs(k), 0, 26));
          lift = Math.max(lift, risk);
        }
      }
    }
    const y =
      Math.max(me.y + h, road.height(ground.s, ground.d) + h * 0.8) +
      (mode === 3 ? 2.45 : 1.6) * lift;
    camera.position.set(x, y, z);
    if (mode === 2) camera.up.set(Math.cos(dir), 0, Math.sin(dir));
    else camera.up.set(0, 1, 0);
    camera.lookAt(
      me.x + Math.cos(theta + orbit) * ahead,
      me.y +
        (mode === 2
          ? 0
          : mode === 3
            ? 0.17
            : mode === 1
              ? 0.24
              : 0.55 - intro * 0.27),
      me.z + Math.sin(theta + orbit) * ahead,
    );
    camera.fov =
      (mode === 2 ? 55 : mode === 3 ? 35 : mode === 1 ? 40 : 48 - 8 * intro) +
      Math.min(5, f.sensors.velocidad * 0.16) +
      Math.max(0, 1.45 - camera.aspect) * 23;
    camera.updateProjectionMatrix();
    cars.forEach((show, i) => show(f.cars[i], t));
    fx(f, t, road.dirt);
    mini(f);
    marks?.(frames, n);
    spray?.(
      frames,
      n,
      (canvas.height * camera.projectionMatrix.elements[5]) / 2,
    );
    wet?.update(renderer, camera, me, t, economy);
    if (wet)
      film(scene, camera, Math.hypot(x - me.x, y - me.y, z - me.z), economy);
    else renderer.render(scene, camera);
  }
  return { load, draw };
}
