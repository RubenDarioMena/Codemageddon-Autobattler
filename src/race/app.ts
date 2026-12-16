import { rallySound } from "./audio";
import {
  createIcons,
  createElement,
  Volume2,
  Flag,
  Mountain,
  Zap,
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Wrench,
  BookOpen,
  Video,
  CodeXml,
  Droplets,
  Timer,
  VolumeX,
  FastForward,
} from "lucide";
import {
  CMGEditor,
  CMGAdaptadorJS,
  CMGAdaptadorPython,
  configurar,
  type Documento,
} from "../../vendor/editor/index.js";
import * as acorn from "acorn";
import * as lezer from "@lezer/python";
import { startWorker } from "../client";
import type { Lang } from "../config";
import {
  FPS,
  STEP,
  LAPS,
  standardKit,
  budget,
  cost,
  gadgets,
  racers,
  type Gadget,
  type Setup,
  type Kit,
} from "./setup";
import { example } from "./examples";
import { raceView } from "./view";
import type { RaceRun } from "./sim";
import layout from "./layout.html?raw";
import "./style.css";

const sensors = {
  tiempo: "segundos simulados",
  agarre: "adherencia de 0 a 1. En el aire vale 0",
  charco: "hay agua bajo las ruedas",
  aguaDelante: "agua en tu línea a medio segundo de distancia (mínimo 5 m)",
  meta: "metros desde la meta, negativos al aproximarte",
  pista: "giro hacia la pista (rad)",
  angulo: "giro hacia el rival más cercano (rad)",
  distancia: "metros al rival más cercano",
  velocidad: "rapidez horizontal (m/s)",
  lateral: "metros desde el centro, + derecha",
  borde: "metros al borde más cercano",
  pendiente: "subida por metro en los próximos 4 m",
  aire: "sin contacto con el suelo",
  vida: "integridad del chasis, 0 a 100",
  turbo: "reserva de impulso, 0 a 100",
  listo: "módulo equipado y recargado",
  boxes: "dentro de la zona de reparación",
  vuelta: "vuelta actual",
  puesto: "posición en carrera",
};
const $ = (id: string) => document.getElementById(id)!;
const input = (id: string) => $(id) as HTMLInputElement;
const button = (id: string) => $(id) as HTMLButtonElement;
const show = (id: string, value: string) => ($(id).textContent = value);
const press = (id: string, on: boolean) =>
  $(id).setAttribute("aria-pressed", String(on));
const store = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {}
};
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export function startRace() {
  document.title = "Carrera Caos · Codemageddon";
  const main = document.querySelector("main")!;
  main.className = "racing wide";
  main.innerHTML = layout;
  createIcons({
    icons: {
      Flag,
      Mountain,
      Zap,
      ArrowLeft,
      RotateCcw,
      StepForward,
      Wrench,
      BookOpen,
      Video,
      CodeXml,
      Droplets,
      Timer,
      VolumeX,
      FastForward,
    },
    root: main,
  });
  const canvas = $("raceCanvas") as HTMLCanvasElement;
  let view: ReturnType<typeof raceView>;
  try {
    view = raceView(canvas, $("map") as HTMLCanvasElement, () => {
      dirty = true;
    });
  } catch (e) {
    $("preflight").textContent =
      "La carrera necesita WebGL 2. Activa la aceleración gráfica del navegador y recarga la página.";
    console.error(e);
    return;
  }
  let sound: ReturnType<typeof rallySound> | undefined,
    audible = false;
  if (!window.AudioContext) $("audio").hidden = true;
  $("audio").onclick = () => {
    audible = !audible;
    press("audio", audible);
    $("audio").replaceChildren(createElement(audible ? Volume2 : VolumeX));
    $("audio").title = audible ? "Silenciar" : "Activar sonido";
    if (audible) {
      sound ??= rallySound();
      sound.resume();
      dirty = true;
    } else sound?.mute();
  };
  let setup: Setup = {
    race: "tierra",
    caos: true,
    kit: standardKit("tierra", true),
  };
  let lang: Lang = "js",
    playing = false,
    dirty = true,
    tick = 0,
    mode = 0,
    orbit = 0,
    zoom = 1,
    marked = -1;
  let run: RaceRun | undefined,
    worker: Worker | undefined,
    timer = 0;
  const kits = new Map<string, Kit>();
  type Attempt = {
    id: string;
    position: number;
    finish: number;
    path: Float32Array;
  };
  const attempts = new Map<string, Attempt>();
  let displayedTurn = -1;
  let previous: Attempt | undefined,
    expanded = false;
  $("moreSensors").onclick = () => {
    expanded = !expanded;
    displayedTurn = -1;
    $("moreSensors").setAttribute("aria-expanded", String(expanded));
    show("moreSensors", expanded ? "Ver menos" : "Ver todos");
    dirty = true;
  };
  function getDoc(): Documento {
    const id = ["rally.v1", setup.race, setup.caos, lang].join(".");
    return {
      id,
      lenguaje: lang,
      texto: read(id) ?? example(setup.caos)[lang],
      revision: 0,
    };
  }
  configurar({ acorn, lezer, codemirror: (window as any).CMGCodeMirror });
  const functions = ["mover", "impulso", "activar"];
  const editor = CMGEditor.crear({
    raiz: $("source"),
    documento: getDoc(),
    forma: "escritorio",
    adaptadores: { js: CMGAdaptadorJS, python: CMGAdaptadorPython },
    proveedor: {
      funciones: () =>
        functions.map((nombre) => ({
          grupo: "Carrera",
          nombre,
          firma: nombre === "mover" ? ["avance", "giro"] : [],
        })),
      vocabulario: () => ({
        objetos: [],
        funciones: functions,
        propiedades: Object.keys(sensors),
      }),
    },
    alCambiar(doc) {
      store(doc.id, doc.texto);
      invalidate();
    },
    alCambiarLenguaje({ lenguaje }) {
      lang = lenguaje as Lang;
      labels();
      invalidate();
      return getDoc();
    },
  });
  function labels() {
    $("program").querySelector("span")!.textContent =
      "kiro." + (lang === "js" ? "js" : "py");
    show("language", lang === "js" ? "JS ⇄ Python" : "Python ⇄ JS");
  }
  function tab(id: string) {
    for (const [b, panel] of [
      ["program", "edit"],
      ["garage", "parts"],
      ["rules", "manual"],
    ]) {
      press(b, b === id);
      $(panel).hidden = b !== id;
    }
    if (id === "program") editor.refrescar();
  }
  for (const id of ["program", "garage", "rules"])
    $(id).onclick = () => tab(id);
  tab("program");
  $("language").onclick = () => {
    lang = lang === "js" ? "python" : "js";
    labels();
    editor.abrir(getDoc());
    prepare(false);
  };
  $("starter").onclick = () => {
    if (!confirm("¿Sustituir el programa de este reto por el ejemplo?")) return;
    const doc = editor.documento(),
      texto = example(setup.caos)[lang];
    store(doc.id, texto);
    editor.abrir({ ...doc, texto, revision: doc.revision + 1 });
    prepare(false);
  };
  $("dictionary").innerHTML = Object.entries(sensors)
    .map(([k, v]) => `<p><code>${k}</code> · ${v}</p>`)
    .join("");
  const lessons = $("lessons") as HTMLDialogElement;
  const guides = import.meta.glob("../../guias/*.html", {
    query: "?raw",
    import: "default",
    eager: true,
  });
  function learn(name: string) {
    pause();
    const file = guides["../../guias/" + name + ".html"];
    if (typeof file !== "string") return;
    for (const b of document.querySelectorAll<HTMLButtonElement>("[data-mode]"))
      b.setAttribute("aria-pressed", String(b.dataset.mode === name));
    ($("lesson") as HTMLIFrameElement).srcdoc = file;
    if (!lessons.open) lessons.showModal();
  }
  $("lessonsRace").onclick = () => learn("carreras");
  $("dismiss").onclick = () => lessons.close();
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-mode]"))
    b.onclick = () => learn(b.dataset.mode!);
  const items = [
    ["motor", "Motor", "2 cr por nivel · más aceleración"],
    ["blindaje", "Blindaje", "1 cr · menos daño, más masa"],
    ["muelles", "Suspensión", "1 cr · absorbe rebotes y mejora el agarre"],
  ] as const;
  for (const [key, label, note] of items) {
    $("sliders").insertAdjacentHTML(
      "beforeend",
      `<label for="${key}">${label}<b id="${key}Value"></b></label><input id="${key}" type="range" min="0" max="3" step="1"/><small>${note}</small>`,
    );
    input(key).oninput = () => {
      setup.kit[key] = input(key).valueAsNumber;
      workshop();
      invalidate();
    };
  }
  const select = $("module") as HTMLSelectElement;
  for (const [id, g] of Object.entries(gadgets))
    select.add(new Option(g.label + " · " + g.price + " cr", id));
  select.onchange = () => {
    setup.kit.modulo = select.value as Gadget;
    workshop();
    invalidate();
  };
  $("defaultKit").onclick = () => {
    Object.assign(setup.kit, standardKit(setup.race, setup.caos));
    workshop();
    invalidate();
  };
  function workshop() {
    const k = setup.kit;
    show("credits", cost(k) + " / " + budget(setup) + " cr");
    $("credits").style.color = cost(k) > budget(setup) ? "#ff7777" : "";
    for (const [id] of items) {
      input(id).value = String(k[id]);
      show(id + "Value", String(k[id]));
    }
    select.value = k.modulo;
    select.disabled = !setup.caos;
    show(
      "description",
      setup.caos
        ? gadgets[k.modulo].info
        : "Selecciona Caos para montar un módulo.",
    );
  }
  function choose(id: string) {
    kits.set(setup.race + setup.caos, setup.kit);
    if (id === "asfalto" || id === "tierra") setup.race = id;
    else setup.caos = id === "chaos";
    setup.kit =
      kits.get(setup.race + setup.caos) ?? standardKit(setup.race, setup.caos);
    for (const key of ["asfalto", "tierra", "practice", "chaos"])
      press(
        key,
        key === setup.race || key === (setup.caos ? "chaos" : "practice"),
      );
    show("trackname", setup.race === "asfalto" ? "APEX 01" : "TIERRA 02");
    main.classList.toggle("mud", setup.race === "tierra");
    show(
      "eventName",
      setup.race.toUpperCase() + " · " + (setup.caos ? "CAOS" : "PRÁCTICA"),
    );
    workshop();
    editor.abrir(getDoc());
    prepare(false);
  }
  for (const key of ["asfalto", "tierra", "practice", "chaos"])
    $(key).onclick = () => choose(key);
  function controls() {
    button("play").disabled = !!worker || cost(setup.kit) > budget(setup);
    $("play").replaceChildren(
      createElement(playing ? Pause : Play),
      worker
        ? "Calculando…"
        : playing
          ? "Pausa"
          : !run
            ? "Ejecutar"
            : tick >= run.frames.length - 1
              ? "Repetir"
              : tick
                ? "Continuar"
                : "Correr",
    );
    for (const id of ["step", "time", "action", "rewind", "waterJump"])
      input(id).disabled = !run;
  }
  function pause() {
    sound?.mute();
    playing = false;
    dirty = true;
    controls();
  }
  function stop() {
    worker?.terminate();
    worker = undefined;
    clearTimeout(timer);
  }
  function error(text: string) {
    $("preflight").hidden = true;
    stop();
    if (main.classList.contains("wide")) $("wide").click();
    $("error").hidden = false;
    show("error", text);
    controls();
  }
  function invalidate() {
    $("preflight").hidden = true;
    stop();
    run = undefined;
    tick = 0;
    pause();
    dirty = false;
    $("delta").hidden = true;
    $("error").hidden = true;
    $("podium").hidden = true;
    show("message", "");
    displayedTurn = -1;
    show("stamp", "Sin ejecutar");
    $("raceCanvas").style.opacity = "0.72";
    show("command", "Ejecuta el programa para ver las órdenes");
    $("values").replaceChildren();
    input("time").value = "0";
    $("time").style.setProperty("--fill", "0%");
    show("clock", "—");
    show("duration", "");
    marked = -1;
    editor.marcas(editor.documento().revision, []);
    if (cost(setup.kit) > budget(setup))
      error("Superas el presupuesto. Reduce piezas en el taller.");
  }
  function prepare(play: boolean) {
    invalidate();
    if (cost(setup.kit) > budget(setup)) return;
    $("preflight").hidden = false;
    worker = startWorker();
    controls();
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error) {
        error(data.error.replace(/^Error: /, ""));
        return;
      }
      $("raceCanvas").style.opacity = "1";
      view.load(setup);
      run = data as RaceRun;
      const key = setup.race + setup.caos,
        id = JSON.stringify([lang, editor.documento().texto, setup.kit]);
      const attempt = attempts.get(key);
      previous = attempt?.id === id ? undefined : attempt;
      attempts.set(key, {
        id,
        position: run.position,
        finish: run.finish,
        path: Float32Array.from(run.frames, (f) => f.cars[0].s),
      });
      input("time").max = String(run.frames.length - 1);
      show("duration", ((run.frames.length - 1) / FPS).toFixed(2) + " s");
      playing = play;
      last = performance.now();
      dirty = true;
      controls();
    };
    worker.onerror = (e) => error(e.message || "No se pudo cargar la carrera");
    timer = window.setTimeout(
      () => error("El programa tardó demasiado. Revisa tus ciclos."),
      16000,
    );
    worker.postMessage({ ...setup, lang, code: editor.documento().texto });
  }
  function jump(n: number) {
    if (!run) return;
    tick = Math.max(0, Math.min(n, run.frames.length - 1));
    dirty = true;
    pause();
  }
  $("waterJump").onclick = () => {
    if (!run) return;
    // Stop in the water, at the strongest part of the next crossing.
    let peak = 0;
    for (let i = Math.floor(tick) + 24; i < run.frames.length; i++) {
      const p = run.frames[i].cars[0];
      if (p.water < 0.35 || p.slip) continue;
      peak = i;
      for (let j = i + 1; j < Math.min(i + 24, run.frames.length); j++) {
        const car = run.frames[j].cars[0];
        if (!car.slip && car.water > run.frames[peak].cars[0].water) peak = j;
      }
      break;
    }
    jump(peak);
  };
  $("rewind").onclick = () => jump(0);
  $("step").onclick = () => jump((Math.floor(tick / STEP) + 1) * STEP);
  input("time").oninput = () => jump(input("time").valueAsNumber);
  $("action").onclick = () => {
    if (!run) return;
    const n = run.frames.findIndex(
      (f, i) =>
        i > tick + 18 &&
        f.fx.some((e) => e.age === 0 && (e.from === 0 || e.to === 0)),
    );
    jump(n < 0 ? run.frames.length - 1 : n + 3);
  };
  $("play").onclick = () => {
    if (!run) {
      prepare(true);
      return;
    }
    if (tick >= run.frames.length - 1) tick = 0;
    playing = !playing;
    if (!playing) sound?.mute();
    last = performance.now();
    dirty = true;
    controls();
  };
  $("cameraMode").onclick = () => {
    mode = (mode + 1) % 4;
    orbit = 0;
    zoom = 1;
    dirty = true;
    $("cameraMode").querySelector("span")!.textContent = [
      "Seguir",
      "Lateral",
      "Cenital",
      "Frontal",
    ][mode];
  };
  $("wide").onclick = () => {
    const wide = main.classList.toggle("wide");
    show("wideText", wide ? "Código" : "Ampliar");
    $("wide").setAttribute("aria-expanded", String(!wide));
    $("wide").setAttribute(
      "aria-label",
      wide ? "Abrir código, taller y guía" : "Ampliar carrera",
    );
    $("wide").title = wide ? "Abrir código, taller y guía" : "Ampliar carrera";
    dirty = true;
    if (!wide) {
      editor.refrescar();
      if (innerWidth <= 820)
        main.querySelector("aside")?.scrollIntoView({ block: "nearest" });
    }
  };
  const pointers = new Map<number, PointerEvent>();
  const distance = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  canvas.onlostpointercapture = (e) => {
    pointers.delete(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    const before = pointers.size === 2 ? distance() : 0;
    pointers.set(e.pointerId, e);
    if (pointers.size === 2 && before > 1)
      zoom = Math.min(
        2,
        Math.max(0.62, (zoom * before) / Math.max(1, distance())),
      );
    else orbit += (e.clientX - previous.clientX) * 0.009;
    dirty = true;
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) pause();
  });
  document.addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || lessons.open) return;
    if (
      (e.target as HTMLElement).closest(
        "aside,input,select,[contenteditable],dialog",
      )
    )
      return;
    if (e.code === "KeyC") $("cameraMode").click();
    if (
      e.code === "Space" &&
      (!(e.target instanceof HTMLButtonElement) || e.target === $("play"))
    ) {
      e.preventDefault();
      button("play").click();
    }
  });
  canvas.ondblclick = () => {
    zoom = 1;
    orbit = 0;
    dirty = true;
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = Math.max(0.62, Math.min(2, zoom * Math.exp(e.deltaY * 0.001)));
    dirty = true;
  };
  new ResizeObserver(() => {
    dirty = true;
  }).observe(canvas);
  const fmt = (n: number) => n.toFixed(2);
  function render(dt: number) {
    dirty = false;
    if (!run) return;
    const n = Math.floor(tick),
      f = run.frames[n],
      { sensors: s, order: o } = f,
      p = f.cars[0];
    view.draw(f, n / FPS, mode, orbit, zoom, run.frames, n, playing, dt);
    if (audible && playing) sound?.update(f, n);
    $("preflight").hidden = true;
    const end = n === run.frames.length - 1;
    $("delta").hidden = !previous;
    if (previous) {
      const difference =
        p.s - previous.path[Math.min(n, previous.path.length - 1)];
      const old = Number.isFinite(previous.finish)
        ? previous.position + ".º · " + fmt(previous.finish) + " s"
        : "sin meta";
      show(
        "delta",
        end || n >= previous.path.length
          ? "Anterior · " + old
          : "vs. anterior  " +
              (difference >= 0 ? "+" : "") +
              difference.toFixed(1) +
              " m",
      );
    }
    show("position", String(end ? run.position : s.puesto));
    show("grip", Math.round(p.grip * 100) + "%");
    show(
      "condition",
      p.air
        ? "En el aire"
        : p.slip
          ? "Tinta"
          : p.water > 0.05
            ? "Charco"
            : setup.race === "tierra"
              ? "Barro"
              : "Asfalto",
    );
    $("traction").classList.toggle("standing", p.water > 0.05);
    $("gripBar").style.width = p.grip * 100 + "%";
    show(
      "chrono",
      Math.floor(n / (FPS * 60))
        .toString()
        .padStart(2, "0") +
        ":" +
        Math.floor((n / FPS) % 60)
          .toString()
          .padStart(2, "0"),
    );
    show(
      "centi",
      "." +
        Math.floor(((n % FPS) * 100) / FPS)
          .toString()
          .padStart(2, "0"),
    );
    show("lap", "Vuelta " + Math.min(LAPS, s.vuelta) + " / " + LAPS);
    show("kmh", String(Math.round(s.velocidad * 3.6)));
    $("life").style.width = s.vida + "%";
    $("fuel").style.width = s.turbo + "%";
    const action = f.fx.find(
      (e) => e.from === 0 && e.kind in gadgets && e.age < 0.6,
    );
    show(
      "message",
      end
        ? ""
        : p.repair
          ? "REPARANDO"
          : p.slip
            ? "SIN AGARRE"
            : p.flash
              ? "¡CONTACTO!"
              : action
                ? gadgets[action.kind as Gadget].label.toUpperCase()
                : p.air
                  ? "EN EL AIRE"
                  : p.boost
                    ? "TURBO"
                    : "",
    );
    $("podium").hidden = !end;
    if (end) {
      const winner = run.standings.indexOf(Math.min(...run.standings));
      $("podium").innerHTML =
        (Number.isFinite(run.finish)
          ? run.position === 1
            ? "¡VICTORIA!"
            : run.position + ".º LUGAR"
          : "TIEMPO AGOTADO") +
        `<small>${fmt(n / FPS)} s · ${Number.isFinite(run.standings[winner]) ? "Ganó " + racers[winner] : "Sin finalistas"}</small>`;
    }
    input("time").value = String(n);
    $("time").style.setProperty(
      "--fill",
      (n / (run.frames.length - 1)) * 100 + "%",
    );
    show("clock", fmt(n / FPS) + " s");
    if (displayedTurn === s.tiempo) return;
    displayedTurn = s.tiempo;
    show(
      "stamp",
      "Turno " +
        Math.round((s.tiempo * FPS) / STEP) +
        " · " +
        s.tiempo.toFixed(1) +
        " s",
    );
    $("values").innerHTML = [
      ["pista", fmt(s.pista) + " rad"],
      ["velocidad", s.velocidad.toFixed(1) + " m/s"],
      ["distancia", s.distancia.toFixed(1) + " m"],
      ["agarre", Math.round(s.agarre * 100) + " %"],
      ["vida", Math.ceil(s.vida) + " %"],
      [
        setup.caos ? "listo" : "turbo",
        setup.caos ? (s.listo ? "Sí" : "No") : Math.ceil(s.turbo) + " %",
      ],
    ]
      .map(([k, v]) => `<div><small>${k}</small>${v}</div>`)
      .join("");
    if (expanded) {
      $("values").innerHTML = Object.entries(s)
        .map(
          ([k, v]) =>
            `<div><small>${k}</small>${typeof v === "number" ? fmt(v) : v ? "Sí" : "No"}</div>`,
        )
        .join("");
    }
    show(
      "command",
      (o.line
        ? "L" + o.line + "  mover(" + fmt(o.drive) + ", " + fmt(o.turn) + ")"
        : "Inercia") +
        (o.boost ? " + impulso" : "") +
        (o.activate ? " + activar" : ""),
    );
    if (marked !== o.line) {
      marked = o.line;
      editor.marcas(
        editor.documento().revision,
        o.line ? [{ clase: "corre", linea: o.line }] : [],
      );
    }
  }
  let last = performance.now();
  function loop(now: number) {
    if (playing && run) {
      const before = Math.floor(tick);
      tick = Math.min(
        run.frames.length - 1,
        tick +
          Math.min(300, Math.max(0, now - last)) *
            (FPS / 1000) *
            Number(input("speed").value),
      );
      if (tick >= run.frames.length - 1) pause();
      dirty ||= before !== Math.floor(tick);
    }
    if (dirty) render(now - last);
    last = now;
    requestAnimationFrame(loop);
  }
  choose("tierra");
  requestAnimationFrame(loop);
}
