import type { Weapon } from "./damage";
export const weapons: Weapon[] = ["bullet", "laser", "acid"];
const icons = {
  sight:
    "M2 12h5m10 0h5M12 2v5m0 10v5 M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M11 12h2",
  reset: "M4 11a8 8 0 1 1 2 7M4 4v7h7",
  exit: "M5 5l14 14M5 19 19 5",
  jump: "M12 18V3M5 10l7-7 7 7M5 21h14",
  view: "M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0",
  fire: "M9 20c-8-5 1-10 0-16 5 2 6 6 6 9l3-4c4 7-1 12-5 12 2-2-1-5-1-5s-3 2-3 4Z",
  bullet: "M7 16V7l5-5 5 5v9H7ZM7 20h10",
  laser: "m3 21 13-13M12 4l2 2M18 1v4M23 7h-4M18 10l2 2M8 20l7-7M4 16l7-7",
  acid: "M6 15Q6 12 12 3q6 9 6 12a6 6 0 1 1-12 0M9 15q0 3 3 3",
};
function icon(key: keyof typeof icons) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    icons[key] +
    '"/></svg>'
  );
}

export function controls(
  start: () => void,
  close: () => void,
  reset: () => void,
) {
  const open = document.createElement("button");
  open.id = "enterRange";
  open.innerHTML = icon("sight") + "FPS";
  open.title = "Entrar en primera persona";
  document.querySelector(".spawnBar")!.append(open);
  open.onclick = start;
  const hud = document.createElement("div");
  hud.id = "range";
  hud.hidden = true;
  hud.innerHTML = `<div class="look"></div>
  <div class="reticle"></div>
  <div class="status"><strong></strong><div class="health"></div><small></small></div>
  <div class="actions">
   <button id="pilot" title="Activar o detener los programas (P)">Pilotos</button>
   <button id="restore" aria-label="Reiniciar prueba" title="Reiniciar (R)">${icon("reset")}</button>
   <button id="inspect" aria-label="Ver personaje" title="Ver personaje (V)">${icon("view")}</button>
   <button id="quit" aria-label="Salir de FPS" title="Salir (Esc)">${icon("exit")}</button>
  </div>
  <div class="arsenal">${weapons.map((w, i) => '<button data-weapon="' + w + '"><b>' + (i + 1) + "</b>" + icon(w) + ["Balas", "Láser", "Ácido"][i] + "</button>").join("")}</div>
  <div class="guide">WASD · Mover &nbsp; ⇧ Correr &nbsp; Espacio · Saltar &nbsp; Clic · Disparar &nbsp; Derecho · Apuntar &nbsp; P · Pilotos &nbsp; R · Reiniciar &nbsp; V · Personaje &nbsp; Esc · Salir</div>
  <div class="stick pad"><i></i></div>
  <button class="pad" id="fire" aria-label="Disparar">${icon("fire")}</button>
  <button class="pad" id="zoom" aria-label="Apuntar">${icon("sight")}</button>
  <button class="pad" id="jump" aria-label="Saltar">${icon("jump")}</button>`;
  document.body.append(hud);
  const el = (s: string) => hud.querySelector<HTMLElement>(s)!;
  const keys = new Set<string>();
  const input = {
    hud,
    keys,
    fire: false,
    trigger: false,
    zoom: false,
    jump: false,
    inspect: false,
    pilots: false,
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
    weapon: weapons[0],
    orbit: 0,
  };
  const look = el(".look"),
    stick = el(".stick");
  const touches = new Map<number, string>();
  const positions = new Map<number, [number, number]>();
  const mobile = matchMedia(
    "(pointer:coarse), (hover:none), (max-width:760px)",
  );
  const touchUI = () => hud.classList.toggle("touch", mobile.matches);
  mobile.addEventListener("change", touchUI);
  touchUI();
  const update = () => {
    el("#pilot").textContent = "Pilotos " + (input.pilots ? "ON" : "OFF");
    for (const [id, v] of [
      ["#pilot", input.pilots],
      ["#inspect", input.inspect],
      ["#zoom", input.zoom],
    ] as const)
      el(id).setAttribute("aria-pressed", String(v));
    for (const btn of hud.querySelectorAll<HTMLElement>("[data-weapon]"))
      btn.setAttribute(
        "aria-pressed",
        String(btn.dataset.weapon === input.weapon),
      );
    hud.classList.toggle("inspecting", input.inspect);
  };
  function clear() {
    keys.clear();
    touches.clear();
    positions.clear();
    input.fire = input.trigger = input.zoom = input.jump = false;
    input.x = input.y = 0;
    el(".stick i").style.transform = "";
    update();
  }
  const select = (i: number) => {
    input.weapon = weapons[(i + 3) % 3];
    update();
  };
  const toggleView = () => {
    clear();
    input.inspect = !input.inspect;
    input.orbit = 0;
    update();
  };
  const pilot = () => {
    input.pilots = !input.pilots;
    update();
  };
  el("#quit").onclick = close;
  el("#restore").onclick = reset;
  el("#inspect").onclick = toggleView;
  el("#pilot").onclick = pilot;
  weapons.forEach(
    (w, i) => (el('[data-weapon="' + w + '"]').onclick = () => select(i)),
  );
  const rotate = (x: number, y: number, rate: number) => {
    if (input.inspect) {
      input.orbit -= x * rate;
      return;
    }
    input.yaw -= x * rate;
    input.pitch = Math.max(-1.52, Math.min(1.4, input.pitch - y * rate));
  };
  hud.oncontextmenu = (e) => e.preventDefault();
  hud.onwheel = (e) => {
    e.preventDefault();
    select(weapons.indexOf(input.weapon) + Math.sign(e.deltaY));
  };
  hud.onpointerdown = (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      "button,.look,.stick",
    );
    if (!target) return;
    if (e.pointerType === "touch") hud.classList.add("touch");
    const action =
      target === look ? "look" : target === stick ? "stick" : target.id;
    if (!["look", "stick", "fire", "zoom", "jump"].includes(action)) return;
    e.preventDefault();
    if (action === "jump") {
      input.jump = true;
      return;
    }
    if (action === "zoom") {
      input.zoom = !input.zoom;
      update();
      return;
    }
    if (action === "look" && e.pointerType === "mouse") {
      if (
        !document.pointerLockElement &&
        look.requestPointerLock &&
        !hud.classList.contains("touch")
      )
        Promise.resolve(look.requestPointerLock()).catch(() => {});
      if (!input.inspect) {
        input.fire = !!(e.buttons & 1);
        input.zoom = !!(e.buttons & 2);
      }
    }
    if (action === "fire") input.fire = true;
    touches.set(e.pointerId, action);
    positions.set(e.pointerId, [e.clientX, e.clientY]);
    if (input.fire) input.trigger = true;
    if (
      e.pointerType !== "mouse" ||
      !look.requestPointerLock ||
      hud.classList.contains("touch")
    )
      target.setPointerCapture(e.pointerId);
    if (action === "stick") moveStick(e);
  };
  function moveStick(e: PointerEvent) {
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.x - r.width / 2,
      y = e.clientY - r.y - r.height / 2;
    const d = Math.max(r.width * 0.37, Math.hypot(x, y));
    input.x = x / d;
    input.y = -y / d;
    el(".stick i").style.transform =
      "translate(" +
      input.x * r.width * 0.3 +
      "px," +
      -input.y * r.height * 0.3 +
      "px)";
  }
  hud.onpointermove = (e) => {
    const act = touches.get(e.pointerId);
    if (act === "stick") moveStick(e);
    if (e.pointerType === "mouse") {
      if (document.pointerLockElement === look || act === "look")
        rotate(e.movementX, e.movementY, input.zoom ? 0.0012 : 0.0025);
      if (
        !input.inspect &&
        (document.pointerLockElement === look || act === "look")
      ) {
        input.fire = !!(e.buttons & 1);
        input.zoom = !!(e.buttons & 2);
      }
    } else if (act === "look" || act === "fire") {
      const [x, y] = positions.get(e.pointerId)!;
      rotate(
        e.clientX - x,
        e.clientY - y,
        (input.zoom ? 1.1 : 2.15) / Math.max(innerHeight, 400),
      );
      positions.set(e.pointerId, [e.clientX, e.clientY]);
    }
  };
  function release(e: PointerEvent) {
    const act = touches.get(e.pointerId);
    touches.delete(e.pointerId);
    positions.delete(e.pointerId);
    if (act === "stick") {
      input.x = input.y = 0;
      el(".stick i").style.transform = "";
    }
    if (act === "fire" || e.pointerType === "mouse") input.fire = false;
    if (e.pointerType === "mouse") input.zoom = false;
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  // Chorded mouse buttons only emit pointerdown for the first button.
  function buttons(e: MouseEvent) {
    if (hud.hidden || input.inspect || document.pointerLockElement !== look)
      return;
    input.zoom = !!(e.buttons & 2);
    input.fire = !!(e.buttons & 1);
    if (e.type === "mousedown" && e.button === 0) input.trigger = true;
  }
  window.addEventListener("mousedown", buttons);
  window.addEventListener("mouseup", buttons);
  document.addEventListener("pointerlockchange", () => {
    if (!document.pointerLockElement && !hud.hidden) {
      clear();
      close();
    }
  });
  window.addEventListener("blur", clear);
  window.addEventListener(
    "keydown",
    (e) => {
      if (hud.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.repeat) return;
      keys.add(e.code);
      if (e.code === "Escape") close();
      if (e.code === "KeyV") toggleView();
      if (e.code === "KeyR") reset();
      if (e.code === "KeyP") pilot();
      if (e.code === "Space") input.jump = true;
      if (/^Digit[123]$/.test(e.code)) select(+e.code.at(-1)! - 1);
    },
    true,
  );
  window.addEventListener(
    "keyup",
    (e) => {
      keys.delete(e.code);
      if (!hud.hidden) e.stopImmediatePropagation();
    },
    true,
  );
  return { input, clear, el, open };
}
