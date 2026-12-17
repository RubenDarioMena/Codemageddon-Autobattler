import * as T from "three";
import { effects } from "./effects";
import { palette } from "./avatar";
import { defaultControl, type Scheme, type Frame, type Command } from "./live";
import type { Weapon } from "./damage";

interface View {
  camera: T.PerspectiveCamera;
  scene: T.Scene;
  track: { at(s: number): { x: number; z: number } };
  load(p: object): void;
  draw(
    f: Frame,
    t: number,
    cam: number,
    rotation: number,
    zoom: number,
    frames: Frame[],
    index: number,
    playing: boolean,
    ms: number,
  ): void;
}
type Painter = (
  c: HTMLCanvasElement,
  map: HTMLCanvasElement,
  redraw: () => void,
) => View;
const modes: Record<Scheme, [string, string, string, string]> = {
  lock: [
    "Persecución",
    "Mira asistida",
    "Gira con A y D. Mantén espacio para disparar al rival frontal más cercano.",
    "Gira con la palanca izquierda. Mantén el gatillo para atacar al rival frontal más cercano.",
  ],
  manual: [
    "Manual",
    "Control total",
    "Conduce con WASD. Apunta y dispara con el ratón.",
    "Conduce con la palanca izquierda. Toca al rival y arrastra para seguir disparando.",
  ],
  gunner: [
    "Artillero",
    "Piloto automático",
    "El piloto sigue la pista. Apunta con el ratón y mantén el clic para disparar.",
    "El piloto sigue la pista. Toca al rival y arrastra para seguir disparando.",
  ],
  twin: [
    "Doble palanca",
    "Torreta de 360°",
    "Gira con A y D. Usa las flechas para disparar en ocho direcciones.",
    "Gira con la palanca izquierda. Inclina la derecha para disparar en cualquier dirección.",
  ],
  lanes: [
    "Carriles",
    "Disparo automático",
    "Pulsa A o D para cambiar de carril. El arma dispara cuando alineas al rival.",
    "Cambia de carril con las flechas. El arma dispara cuando alineas al rival.",
  ],
};
const keys = Object.keys(modes) as Scheme[];
const weapons: Weapon[] = ["bullet", "laser", "acid"];
const clock = (t: number) =>
  Math.floor(t / 60) + ":" + (t % 60).toFixed(2).padStart(5, "0");
const cross =
  '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><circle cx="16" cy="16" r="10"/><path d="M16 0v10m0 12v10M0 16h10m12 0h10"/><circle cx="16" cy="16" r="2"/></svg>';
export function race(
  paint: Painter,
  makeWorker: () => Worker,
  names: string[],
) {
  document.title = "Astra · Prueba de controles";
  const worker = makeWorker();
  const root = document.createElement("div");
  root.id = "astra";
  document.body.append(root);
  root.innerHTML = `<canvas id="road"></canvas><div class="veil"></div>
 <section id="chooser">
 <header><span class="brand"><i></i> ASTRA</span><nav><a href="#cristal">Cristal</a><a href="#sandbox">Sandbox FPS ↗</a></nav></header>
 <div class="intro"><small>ASFALTO &nbsp; / &nbsp; 2 VUELTAS &nbsp; / &nbsp; 6 PILOTOS</small>
 <h1>Conduce y dispara</h1></div>
 <div id="schemes">${keys.map((k, i) => '<button data-scheme="' + k + '"><b>0' + (i + 1) + "</b><strong>" + modes[k][0] + "</strong><span>" + modes[k][1] + "</span><i></i></button>").join("")}</div>
 <p id="how"></p>
 <div class="launch"><button id="start" disabled>Preparando pista…</button><button id="retry">Reiniciar</button></div>
 </section>
 <section id="hud">
 <div class="lap"><strong id="position"></strong><span id="laps"></span><span id="timer"></span><i></i></div>
 <button id="pause" aria-label="Pausa y esquemas"><b>Ⅱ</b> <span></span></button>
 <canvas id="tracker" width="320" height="200"></canvas>
 <div id="mark"></div><div id="cursor">${cross}</div>
 <div class="racks">${weapons.map((w, i) => '<button data-weapon="' + w + '"><b>' + (i + 1) + "</b>" + ["Balas", "Láser", "Ácido"][i] + "</button>").join("")}</div>
 <div class="tally"></div>
 <div id="steer" class="pad"><i></i></div><div id="turret" class="pad"><i>${cross}</i></div>
 <button id="trigger" aria-label="Disparar">${cross}</button>
 <button id="leftLane" aria-label="Carril izquierdo">‹</button><button id="rightLane" aria-label="Carril derecho">›</button>
 <button id="brake">Freno</button><button id="nitro">Turbo</button>
 <div id="driveInfo"><strong></strong><span> KM/H</span><div><i></i></div></div>
 <div id="tips"></div>
 </section>
 <section id="result"><small>RESULTADO</small><h2></h2><div id="score"></div><div id="history"></div>
 <div class="launch"><button id="again">Repetir</button><button id="change">Cambiar controles</button></div></section>
 <div id="issue" hidden></div>`;
  const el = (s: string) => root.querySelector<HTMLElement>(s)!;
  const canvas = el("#road") as HTMLCanvasElement;
  const problem = (message: string) => {
    el("#issue").hidden = false;
    el("#issue").textContent = message;
  };
  worker.onerror = (e) =>
    problem(e.message || "No se pudo iniciar el circuito.");
  let view: View;
  try {
    view = paint(canvas, el("#tracker") as HTMLCanvasElement, () => {});
    view.load({ race: "asfalto", caos: false, kit: { modulo: "nada" } });
  } catch {
    problem(
      "Se necesita WebGL 2. Abre el enlace en el navegador del dispositivo.",
    );
    return;
  }
  const fx = effects(view.scene),
    arrow = new T.Vector3();
  let mode: Scheme = "lock",
    weapon: Weapon = "bullet",
    frame: Frame | undefined,
    waiting = false,
    dirty = true;
  let phase: "menu" | "running" | "result" = "menu",
    last = 0,
    lag = 0,
    restart = false,
    changing = false;
  const touch = matchMedia("(pointer:coarse), (hover:none)");
  let digital = touch.matches;
  const inputs = new Set<string>();
  const active = new Map<number, string>();
  let dx = 0,
    dy = 0,
    ax = 0,
    ay = 0,
    lane = 0,
    trigger = false;
  let aimPoint: { x: number; y: number } | null = null;
  const records: { mode: string; time: string; hits: string; place: string }[] =
    [];
  try {
    records.push(
      ...JSON.parse(localStorage.getItem("astra-times-v1") || "[]").slice(0, 5),
    );
  } catch {}
  function clear() {
    active.clear();
    inputs.clear();
    dx = dy = ax = ay = 0;
    trigger = false;
    aimPoint = null;
    for (const child of root.querySelectorAll<HTMLElement>(".pad i"))
      child.style.transform = "";
  }
  function setWeapon(w: Weapon) {
    weapon = w;
    root.style.setProperty("--shot", palette[w]);
    for (const btn of root.querySelectorAll<HTMLElement>("[data-weapon]"))
      btn.setAttribute("aria-pressed", String(btn.dataset.weapon === w));
  }
  function select(key: Scheme) {
    if (mode !== key && frame?.elapsed) changing = true;
    mode = key;
    root.dataset.mode = key;
    root.classList.toggle("digital", digital);
    for (const btn of root.querySelectorAll<HTMLElement>("[data-scheme]"))
      btn.setAttribute("aria-pressed", String(btn.dataset.scheme === key));
    el("#how").textContent = modes[key][digital ? 3 : 2];
    el("#pause span").textContent = modes[key][0];
    el("#tips").textContent =
      modes[key][2] +
      "   ·   Mayús para turbo   ·   S para frenar   ·   Esc para pausar";
  }
  function menu() {
    clear();
    phase = "menu";
    root.dataset.phase = phase;
    dirty = true;
    const resume = !!frame?.elapsed && !frame.done;
    el("#retry").hidden = !resume;
    el("#start").textContent = !frame
      ? "Preparando pista…"
      : resume
        ? "Continuar  →"
        : "Correr  →";
  }
  function request(reset: boolean, steps: number, input: Command) {
    waiting = true;
    worker.postMessage({ astra: reset ? "reset" : "step", input, steps });
  }
  function run(reset: boolean) {
    clear();
    phase = "running";
    root.dataset.phase = phase;
    dirty = true;
    lag = 0;
    last = performance.now();
    if (reset) {
      lane = 0;
      changing = false;
      fx.clear();
      restart = true;
    }
  }
  function result() {
    if (!frame) return;
    clear();
    phase = "result";
    root.dataset.phase = phase;
    const finished = frame.progress >= 1,
      place = finished ? frame.sensors.puesto + "º" : "DNF";
    const hits = frame.hits + " / " + frame.fired;
    const time = clock(frame.elapsed);
    el("#result h2").textContent = finished
      ? place + " de 6"
      : "Tiempo agotado";
    el("#score").textContent = time + "   ·   " + hits + " impactos";
    records.unshift({
      mode: changing ? "Mixto" : modes[mode][0],
      time,
      place,
      hits,
    });
    records.splice(5);
    try {
      localStorage.setItem("astra-times-v1", JSON.stringify(records));
    } catch {}
    const history = el("#history");
    history.replaceChildren();
    for (const row of [
      { mode: "Esquema", place: "Pos.", time: "Tiempo", hits: "Aciertos" },
      ...records,
    ]) {
      for (const key of ["mode", "place", "time", "hits"] as const) {
        const item = document.createElement("span");
        item.textContent = row?.[key];
        history.append(item);
      }
    }
  }
  function stick(e: PointerEvent, id: string) {
    const circle = el("#" + id),
      r = circle.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2;
    const len = Math.max(r.width * 0.35, Math.hypot(x, y));
    if (id === "steer") {
      dx = x / len;
      dy = -y / len;
    } else {
      ax = x / len;
      ay = -y / len;
    }
    circle.firstElementChild!.setAttribute(
      "style",
      "transform:translate(" +
        (x / len) * r.width * 0.31 +
        "px," +
        (y / len) * r.height * 0.31 +
        "px)",
    );
  }
  function switchLane(d: number) {
    lane = Math.max(-1, Math.min(1, lane + d));
  }
  function aimAt(e: PointerEvent) {
    aimPoint = { x: e.clientX, y: e.clientY };
  }
  const direct = () => mode === "gunner" || mode === "manual";
  root.onpointerdown = (e) => {
    if (e.pointerType === "touch" && !digital) {
      digital = true;
      select(mode);
    }
    if (phase !== "running") return;
    const element = (e.target as HTMLElement).closest<HTMLElement>(
      "button,.pad,#road",
    );
    if (!element) return;
    const id = element.id;
    if (!["road", "steer", "turret", "brake", "nitro", "trigger"].includes(id))
      return;
    e.preventDefault();
    element.setPointerCapture(e.pointerId);
    active.set(e.pointerId, id);
    if (id === "road" && direct()) aimAt(e);
    if (id === "trigger" || (id === "road" && (direct() || mode === "lock")))
      trigger = true;
    if (id === "steer" || id === "turret") stick(e, id);
  };
  root.onpointermove = (e) => {
    if (phase !== "running") return;
    const id = active.get(e.pointerId);
    if (id === "steer" || id === "turret") stick(e, id);
    if (direct() && (id === "road" || e.pointerType === "mouse")) aimAt(e);
  };
  function release(e: PointerEvent) {
    const id = active.get(e.pointerId);
    if (id === "steer" || id === "turret") {
      el("#" + id + " i").style.transform = "";
      if (id === "steer") dx = dy = 0;
      else ax = ay = 0;
    }
    active.delete(e.pointerId);
  }
  root.onpointerup = root.onpointercancel = release;
  root.oncontextmenu = (e) => e.preventDefault();
  el("#leftLane").onclick = () => switchLane(-1);
  el("#rightLane").onclick = () => switchLane(1);
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Escape" && !e.repeat) {
      if (phase === "running") menu();
      else if (phase === "menu" && frame) run(frame.done);
      return;
    }
    if (phase !== "running") return;
    e.preventDefault();
    inputs.add(e.code);
    if (e.repeat) return;
    if (e.code === "KeyR") run(true);
    if (e.code === "Space") trigger = true;
    if (/^Digit[123]$/.test(e.code)) setWeapon(weapons[+e.code.slice(-1) - 1]);
    if (mode === "lanes" && ["KeyA", "KeyD"].includes(e.code))
      switchLane(e.code === "KeyA" ? -1 : 1);
  });
  window.addEventListener("keyup", (e) => inputs.delete(e.code));
  window.addEventListener("blur", () => {
    if (phase === "running") menu();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && phase === "running") menu();
  });
  window.addEventListener("resize", () => {
    dirty = true;
  });
  for (const k of keys)
    el('[data-scheme="' + k + '"]').onclick = () => select(k);
  for (const w of weapons)
    el('[data-weapon="' + w + '"]').onclick = () => setWeapon(w);
  el("#pause").onclick = menu;
  el("#change").onclick = menu;
  el("#start").onclick = () => run(!!frame?.done);
  el("#again").onclick = el("#retry").onclick = () => run(true);
  const down = (k: string) => +inputs.has(k);
  const pressed = (id: string) => Array.from(active.values()).includes(id);
  function command(): Command {
    const car = frame!.cars[0];
    let aim: number | null = null;
    let fire =
      trigger || inputs.has("Space") || pressed("trigger") || pressed("road");
    if (mode === "twin") {
      const x = ax + down("ArrowRight") - down("ArrowLeft"),
        y = ay + down("ArrowUp") - down("ArrowDown");
      fire = Math.hypot(x, y) > 0.18;
      const p = view.track.at(car.s - 3),
        q = view.track.at(car.s + 8);
      aim = Math.atan2(p.z - q.z, q.x - p.x) - Math.atan2(x, y);
    } else if (direct()) {
      aim = car.yaw;
      if (aimPoint) {
        arrow
          .set(
            (aimPoint.x / innerWidth) * 2 - 1,
            1 - (aimPoint.y / innerHeight) * 2,
            0.5,
          )
          .unproject(view.camera);
        const cam = view.camera.position;
        arrow.sub(cam).normalize();
        const length =
          arrow.y < -0.01 ? Math.min(70, (car.y + 0.48 - cam.y) / arrow.y) : 70;
        arrow.multiplyScalar(length).add(cam);
        aim = Math.atan2(car.z - arrow.z, arrow.x - car.x);
      }
    }
    const brake = inputs.has("KeyS") || pressed("brake") || dy < -0.4;
    const gas = brake
      ? -1
      : mode === "manual"
        ? Math.max(down("KeyW"), dy, 0)
        : 1;
    const boost =
      pressed("nitro") || inputs.has("ShiftLeft") || inputs.has("ShiftRight");
    trigger = false;
    return {
      scheme: mode,
      gas,
      steer: Math.min(1, Math.max(-1, down("KeyA") - down("KeyD") - dx)),
      boost,
      lane,
      weapon,
      aim,
      fire,
    };
  }
  function stats(f: Frame) {
    const s = f.sensors,
      t = f.target;
    el("#position").textContent = s.puesto + "º / 6";
    el("#laps").textContent = "Vuelta " + Math.min(2, s.vuelta) + "/2";
    el("#timer").textContent = clock(f.elapsed);
    el(".lap i").style.width = f.progress * 100 + "%";
    el("#driveInfo strong").textContent = String(Math.round(s.velocidad * 3.6));
    el("#driveInfo i").style.width = s.turbo + "%";
    el(".tally").textContent = f.hits + " / " + f.fired + " impactos";
    const mark = el("#mark"),
      cursor = el("#cursor");
    mark.hidden = true;
    cursor.hidden = !direct() || !aimPoint;
    if (aimPoint) {
      cursor.style.left = aimPoint.x + "px";
      cursor.style.top = aimPoint.y + "px";
    }
    if (t > 0) {
      const car = f.cars[t];
      arrow.set(car.x, car.y + 1.56, car.z).project(view.camera);
      if (arrow.z < 1 && Math.abs(arrow.x) < 0.96 && Math.abs(arrow.y) < 0.95) {
        mark.hidden = false;
        mark.style.left = (1 + arrow.x) * 50 + "%";
        mark.style.top = (1 - arrow.y) * 50 + "%";
        mark.textContent =
          names[t] + " · " + Math.ceil(car.life) + "% " + f.status[t];
      }
    }
  }
  worker.onmessage = ({ data: f }: { data: Frame & { error?: string } }) => {
    waiting = false;
    if (f.error) {
      problem(f.error);
      menu();
      return;
    }
    const first = !frame;
    frame = f;
    dirty = true;
    if (first) {
      (el("#start") as HTMLButtonElement).disabled = false;
      menu();
    }
    for (const shot of f.shots) {
      const start = new T.Vector3().copy(shot.from),
        end = new T.Vector3().copy(shot.to);
      fx.line(start, end, shot.weapon);
      if (shot.target > 0) fx.splash(end, shot.weapon);
    }
    if (f.done && !restart) result();
  };
  function loop(now: number) {
    const dt = Math.min(0.1, Math.max(0, (now - last) * 0.001));
    last = now;
    if (phase === "running") {
      lag = Math.min(lag + dt * 60, 6);
      if (!waiting && restart) {
        restart = false;
        request(true, 0, defaultControl);
      } else if (!waiting && frame && lag >= 1) {
        const n = Math.floor(lag);
        lag -= n;
        request(false, n, command());
      }
      fx.update(dt, []);
    }
    if (frame && dirty) {
      dirty = false;
      const menu = phase === "menu";
      view.draw(
        frame,
        frame.elapsed,
        menu ? 1 : mode === "twin" ? 2 : mode === "manual" ? 5 : 4,
        0,
        menu ? 1.17 : mode === "twin" ? 0.72 : 1,
        [frame],
        0,
        true,
        dt * 1000,
      );
      if (!menu) stats(frame);
    }
    requestAnimationFrame(loop);
  }
  select("lock");
  setWeapon("bullet");
  menu();
  request(true, 0, defaultControl);
  requestAnimationFrame(loop);
}
