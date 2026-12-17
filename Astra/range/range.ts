import * as T from "three";
import { controls } from "./controls";
import { makeAvatar, palette } from "./avatar";
import { effects } from "./effects";
import { fresh, type Hit, type Damage, type Weapon, type Zone } from "./damage";

interface Unit {
  id: number;
  model: number;
  damage?: Damage;
  sensors: { x: number; z: number; rumbo: number; velocidad: number };
}
interface Sandbox {
  refresh(): void;
  state(): { units: Unit[] };
  selected(): number;
  busy(): boolean;
  stop(): void;
  step(steps: number, shots: Hit[], idle: boolean): void;
  name(id: number): string;
  buggy(model: number): boolean;
  scene: T.Scene;
  renderer: T.WebGLRenderer;
  models: Map<number, { group: T.Group }>;
  takeover(on: boolean): void;
}
const V = T.Vector3;
const zones = { chassis: "Chasis", motor: "Motor", wheel: "Ruedas" };
const clamp = (n: number, r: number) => Math.max(-r, Math.min(r, n));
const cadence = { bullet: 0.15, laser: 0.09, acid: 0.56 };

export function mount(lab: Sandbox) {
  const { renderer, scene, models } = lab;
  const canvas = renderer.domElement,
    stage = canvas.parentElement!;
  const { input: c, clear, el, open } = controls(start, close, reset);
  const camera = new T.PerspectiveCamera(61, 1, 0.032, 820);
  const body = new T.Scene(),
    sun = new T.DirectionalLight(0xfff8e9, 2.1);
  sun.position.set(4, 8, 5);
  body.add(new T.HemisphereLight(0xfafdff, 0x92b6ff, 1.84), sun);
  const avatar = makeAvatar(body),
    fx = effects(scene),
    player = avatar.root;
  const pos = player.position;
  const ray = new T.Raycaster(),
    front = new V(),
    muzzle = new V();
  const shots: Hit[] = [];
  const acid: { p: T.Vector3; v: T.Vector3; life: number }[] = [];
  let last = 0,
    time = 0,
    lag = 0,
    vy = 0,
    cooldown = 0,
    kick = 0,
    mark = 0,
    report = 0,
    focus = 0,
    zone: Zone = "chassis";
  let restarting = false,
    spawn = true,
    wasAuto = true,
    active = false;
  const healthy = fresh();
  const units = () => lab.state().units;
  function start() {
    if (active) return;
    lab.stop();
    if (!lab.busy() && !units().length)
      document.getElementById("spawn")!.click();
    (document.activeElement as HTMLElement)?.blur();
    wasAuto = renderer.autoClear;
    lab.takeover(true);
    active = true;
    c.hud.hidden = false;
    c.hud.prepend(canvas);
    c.inspect = false;
    c.pilots = false;
    restarting = false;
    report = 0;
    clear();
    spawn = true;
    last = lag = 0;
    cooldown = kick = mark = 0;
  }
  function close() {
    if (!active) return;
    active = false;
    clear();
    c.hud.hidden = true;
    if (document.pointerLockElement) document.exitPointerLock();
    stage.prepend(canvas);
    renderer.autoClear = wasAuto;
    shots.length = acid.length = 0;
    fx.clear();
    lab.takeover(false);
    lab.refresh();
    open.focus();
  }
  function reset() {
    restarting = true;
    clear();
    shots.length = acid.length = 0;
    fx.clear();
    cooldown = kick = mark = report = lag = 0;
  }
  function place() {
    const target = units().find((u) => u.id === lab.selected()) ?? units()[0];
    if (!target) return;
    focus = target.id;
    zone = "chassis";
    const { x, z } = target.sensors;
    const big = lab.buggy(target.model),
      distance = big ? 7.6 : 4.2;
    for (let i = 0; i < 24; i++) {
      const a = 0.43 + i * 2.4;
      pos.set(x + distance * Math.sin(a), 0, z + distance * Math.cos(a));
      if (
        Math.max(Math.abs(pos.x), Math.abs(pos.z)) < 31 &&
        !units().some(
          (u) => Math.hypot(pos.x - u.sensors.x, pos.z - u.sensors.z) < 2.65,
        )
      )
        break;
    }
    c.yaw = Math.atan2(pos.x - x, pos.z - z);
    c.pitch = Math.atan2((big ? 0.99 : 0.55) - 1.62, distance);
    vy = 0;
    spawn = false;
  }
  function walk(dt: number) {
    const key = (k: string) => +c.keys.has(k);
    const x = c.x + key("KeyD") - key("KeyA"),
      z = c.y + key("KeyW") - key("KeyS");
    const mag = Math.hypot(x, z),
      s = Math.sin(c.yaw),
      cs = Math.cos(c.yaw);
    const speed = c.zoom
      ? 2.1
      : key("ShiftLeft") || key("ShiftRight") || Math.hypot(c.x, c.y) > 0.93
        ? 7
        : 4.2;
    const step = (speed * dt) / Math.max(1, mag);
    pos.x += (x * cs - z * s) * step;
    pos.z -= (z * cs + x * s) * step;
    if (pos.y === 0) vy = c.jump ? 4.65 : 0;
    c.jump = false;
    vy -= dt * 10;
    pos.y = Math.max(0, pos.y + vy * dt);
    // Constrain the feet to the platform and slide along oriented vehicle hulls.
    for (const u of units()) {
      const { x, z, rumbo } = u.sensors,
        big = lab.buggy(u.model);
      const cos = Math.cos(rumbo),
        sin = Math.sin(rumbo);
      const dx = (pos.x - x) * cos - (pos.z - z) * sin,
        dz = (pos.z - z) * cos + (pos.x - x) * sin;
      const px = (big ? 2.23 : 1.15) - Math.abs(dx),
        pz = (big ? 1.96 : 1.03) - Math.abs(dz);
      if (px > 0 && pz > 0) {
        const ax = px < pz ? Math.sign(dx || 1) * px : 0,
          az = px >= pz ? Math.sign(dz || 1) * pz : 0;
        pos.x += cos * ax + sin * az;
        pos.z += cos * az - sin * ax;
      }
    }
    pos.x = clamp(pos.x, 31.62);
    pos.z = clamp(pos.z, 31.62);
    return Math.min(1, mag);
  }
  // Test the rendered vehicle meshes, excluding transparent shadows and effects.
  function trace(origin: T.Vector3, dir: T.Vector3, limit = 90) {
    ray.set(origin, dir);
    ray.camera = camera;
    ray.far = dir.y < 0 ? Math.min(limit, -origin.y / dir.y) : limit;
    let contact: undefined | { unit: Unit; point: T.Vector3; zone: Zone };
    for (const u of units()) {
      const model = models.get(u.id)?.group;
      if (!model) continue;
      const { x, z, rumbo } = u.sensors;
      if (ray.ray.distanceSqToPoint(new V(x, 1, z)) > 12) continue;
      model.updateMatrixWorld(true);
      const hit = ray.intersectObject(model, true).find((h) => {
        const mesh = h.object as T.Mesh;
        if (!mesh.isMesh || (mesh.material as T.Material).transparent)
          return false;
        for (let o: T.Object3D | null = mesh; o; o = o.parent)
          if (!o.visible) return false;
        return true;
      });
      if (!hit || hit.distance >= ray.far) continue;
      ray.far = hit.distance;
      const p = hit.point,
        big = lab.buggy(u.model),
        dx = p.x - x,
        dz = p.z - z;
      const left = dx * Math.sin(rumbo) + dz * Math.cos(rumbo),
        along = dx * Math.cos(rumbo) - dz * Math.sin(rumbo);
      const wheel = big
        ? !!(hit.object as T.InstancedMesh).isInstancedMesh
        : Math.abs(left) > 0.44 && p.y < 0.67;
      contact = {
        unit: u,
        point: p,
        zone: wheel
          ? "wheel"
          : along < (big ? -0.78 : -0.32)
            ? "motor"
            : "chassis",
      };
    }
    return { contact, end: contact?.point ?? ray.ray.at(ray.far, new V()) };
  }
  function impact(hit: ReturnType<typeof trace>, dir: T.Vector3, w: Weapon) {
    if (hit.contact) {
      const { unit, point } = hit.contact;
      fx.mark(unit, point, w);
      zone = hit.contact.zone;
      focus = unit.id;
      mark = 0.16;
      report = 1;
      shots.push({
        weapon: w,
        id: focus,
        zone,
        x: point.x,
        z: point.z,
        dx: dir.x,
        dz: dir.z,
      });
    }
    if (hit.contact || hit.end.y < 0.01) fx.splash(hit.end, w);
  }
  function projectiles(dt: number) {
    for (let i = acid.length - 1; i >= 0; i--) {
      const a = acid[i];
      a.life -= dt;
      a.v.y -= 9.81 * dt;
      const dir = a.v.clone().normalize(),
        hit = trace(a.p, dir, a.v.length() * dt);
      if (hit.contact || hit.end.y < 0.01 || a.life <= 0) {
        impact(hit, dir, "acid");
        acid.splice(i, 1);
      } else {
        a.p.copy(hit.end);
        fx.spawn(a.p, palette.acid, 0.106, 0.14);
      }
    }
  }
  function status() {
    const u = units().find((u) => u.id === focus);
    if (!u) return;
    const d = u.damage ?? healthy;
    const name =
      lab.name(focus) + "  ·  " + u.sensors.velocidad.toFixed(1) + " m/s";
    if (el(".status strong").textContent !== name)
      el(".status strong").textContent = name;
    const hp = (Object.keys(zones) as Zone[])
      .map((k) => zones[k] + " " + Math.ceil(d[k]) + "%")
      .join("  ");
    if (el(".health").textContent !== hp) el(".health").textContent = hp;
    const label =
      d.chassis <= 0
        ? "Chasis inutilizado"
        : d.motor <= 0
          ? "Motor inutilizado"
          : zones[zone] +
            (d.acid[zone]
              ? " · Corrosión " + (d.acid[zone] / 60).toFixed(1) + " s"
              : d.heat > 0.01
                ? " · Calor " + Math.round(d.heat * 100) + "%"
                : report > 0
                  ? " · Impacto"
                  : "");
    if (el(".status small").textContent !== label)
      el(".status small").textContent = label;
    c.hud.classList.toggle("hit", mark > 0);
    c.hud.style.setProperty("--weapon", palette[c.weapon]);
  }
  function frame(now: number) {
    const dt = Math.min(0.075, (now - (last || now)) / 1000);
    last = now;
    if (document.hidden) {
      clear();
      return;
    }
    if (restarting) {
      if (!lab.busy()) {
        document.getElementById("rewind")!.click();
        spawn = true;
        restarting = false;
      }
      return;
    }
    if (spawn) {
      if (lab.busy()) return;
      if (!units().length) {
        document.getElementById("spawn")!.click();
        return;
      }
      place();
    }
    const w = c.hud.clientWidth,
      h = c.hud.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(18e5 / (w * h)));
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    ) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    }
    time += dt;
    lag = Math.min(lag + dt * 60, 8);
    mark -= dt;
    report -= dt;
    cooldown = Math.max(0, cooldown - dt);
    kick = Math.max(0, kick - dt * 7);
    const walkAmount = c.inspect ? 0 : walk(dt);
    player.rotation.y = c.yaw;
    camera.aspect = w / h;
    camera.fov = c.inspect ? 43 : c.zoom ? 40 : w < h ? 75 : 61;
    camera.updateProjectionMatrix();
    avatar.pose(
      time,
      walkAmount,
      kick,
      c.weapon,
      c.zoom,
      c.inspect ? 0 : c.pitch,
      camera.aspect,
      c.inspect,
    );
    if (c.inspect) {
      const a = c.yaw + Math.PI + 0.52 + c.orbit + Math.sin(time * 0.55) * 0.4;
      const dist = Math.max(3.6, 1.65 / camera.aspect);
      camera.position.set(
        pos.x + Math.sin(a) * dist,
        pos.y + 1.46,
        pos.z + Math.cos(a) * dist,
      );
      camera.lookAt(pos.x, pos.y + 0.96, pos.z);
    } else {
      camera.position.copy(pos);
      camera.position.y += 1.62;
      camera.rotation.set(c.pitch, c.yaw, 0, "YXZ");
    }
    camera.getWorldDirection(front);
    avatar.muzzle.getWorldPosition(muzzle);
    fx.update(dt, units());
    projectiles(dt);
    if (!c.inspect) {
      const aim = trace(camera.position, front);
      if (aim.contact && report <= 0) {
        focus = aim.contact.unit.id;
        zone = aim.contact.zone;
      }
      if (c.fire && c.weapon === "laser" && cooldown > 0)
        fx.line(muzzle, aim.end, "laser");
      if ((c.fire || c.trigger) && !cooldown) {
        const weapon = c.weapon;
        cooldown = cadence[weapon];
        kick = 1;
        if (weapon === "acid") {
          const v = aim.end.clone().sub(muzzle),
            travel = v.length() / 23;
          v.normalize().multiplyScalar(23);
          v.y += Math.min(travel, 0.55) * 4.905;
          acid.push({ p: muzzle.clone(), v, life: 2.6 });
        } else {
          fx.line(muzzle, aim.end, weapon);
          impact(aim, front, weapon);
        }
      }
    }
    c.trigger = false;
    if (!lab.busy() && lag >= 1) {
      const steps = Math.floor(lag);
      lag -= steps;
      lab.step(steps, shots.splice(0), !c.pilots);
    }
    status();
    renderer.autoClear = true;
    renderer.render(scene, camera);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(body, camera);
    renderer.autoClear = wasAuto;
  }
  if (location.hash === "#cristal")
    requestAnimationFrame(() => {
      start();
      el("#inspect").click();
    });
  return { active: () => active, frame, close };
}
export { race } from "./race";
