import { changes, decisionAt, describeAngle, readingTime } from "./decisions";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "@fontsource/chakra-petch/latin-500.css";
import "@fontsource/chakra-petch/latin-600.css";
import "@fontsource/b612/latin-700.css";
import "@fontsource/b612-mono/latin-700.css";
import "../vendor/editor/estilos/tema.css";
import "../vendor/editor/estilos/editor.css";
import "../vendor/editor/estilos/edicion.css";
import "../vendor/editor/estilos/autonomo.css";
import "../vendor/editor/estilos/codemirror.css";
import "./style.css";
import {
  createIcons,
  createElement,
  CircleHelp,
  VolumeX,
  Volume2,
  Maximize,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Focus,
  Play,
  Pause,
  Square,
  StepForward,
  Wrench,
  BookOpen,
  Activity,
  CodeXml,
  ChevronLeft,
  ChevronRight,
  PictureInPicture2,
  ArrowDownToLine,
  X,
  Settings2,
} from "lucide";
import {
  CMGEditor,
  CMGAdaptadorJS,
  CMGAdaptadorPython,
  configurar,
  type Documento,
} from "../vendor/editor/index.js";
import * as acorn from "acorn";
import * as lezer from "@lezer/python";
import { pilots, exhibition, HZ, type Lang } from "./config";
import { library } from "./library";
import { atajos, iconos } from "./palette";
import type { Run, Frame } from "./duel";
import { createScene } from "./art";

const $ = (id: string) =>
  id === "main"
    ? document.querySelector("main")!
    : document.getElementById(id)!;
const input = (id: string) => $(id) as HTMLInputElement;
const press = (id: string, on: boolean) =>
  $(id).setAttribute("aria-pressed", String(on));
createIcons({
  icons: {
    CircleHelp,
    VolumeX,
    Maximize,
    Maximize2,
    Minus,
    Plus,
    Focus,
    Play,
    Square,
    StepForward,
    Wrench,
    BookOpen,
    Activity,
    CodeXml,
    ChevronLeft,
    ChevronRight,
    X,
    Settings2,
  },
});
const canvas = $("world") as HTMLCanvasElement;
const scene = createScene(canvas);
let cinema = true;
let run: Run | undefined,
  first: Frame | undefined,
  tick = 0,
  playing = false,
  scan = false,
  dirty = true,
  worker: Worker | undefined,
  timeout = 0;
let audio: AudioContext | undefined,
  sound = false;
function beep(hz: number, duration: number, volume = 0.065) {
  if (!sound || !audio) return;
  const osc = audio.createOscillator(),
    vol = audio.createGain(),
    t = audio.currentTime;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(hz * 0.32, t + duration);
  vol.gain.setValueAtTime(volume, t);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(vol).connect(audio.destination);
  osc.start();
  osc.stop(t + duration);
}
$("sound").onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  sound = !sound;
  press("sound", sound);
  $("sound").replaceChildren(createElement(sound ? Volume2 : VolumeX));
  $("sound").querySelector("svg")?.classList.add("lucide");
  beep(660, 0.2);
};
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
if (!document.fullscreenEnabled) $("full").hidden = true;
const guide = $("guide") as HTMLDialogElement;
$("help").onclick = $("api").onclick = () => {
  pause();
  guide.showModal();
};
$("close").onclick = () => guide.close();

const builds = pilots.map((p) => ({ ...p.build }));
let active = 0,
  build = builds[0];
const languages: Lang[] = ["js", "js"];
const key = (i: number, l: string) => "sumo.v2." + i + "." + l;

const params = ["mass", "power", "grip"] as const;
function workshop() {
  params.forEach((k, i) => {
    const slider = input(k);
    slider.value = String(build[k]);
    slider.previousElementSibling!.textContent =
      build[k] + [" kg", " N", " μ"][i];
    slider.oninput = () => {
      build[k] = slider.valueAsNumber;
      workshop();
      invalidate();
    };
  });
  const a = Math.min(build.power / build.mass, build.grip * 9.81);
  $("force").textContent =
    "Aceleración máxima teórica · " + a.toFixed(2) + " m/s²";
  $("specs").textContent =
    pilots.map((p, i) => p.name + " " + builds[i].mass + " kg").join(" · ") +
    " · " +
    HZ +
    " Hz";
}
workshop();
$("factory").onclick = () => {
  Object.assign(build, pilots[active].build);
  workshop();
  invalidate();
};
const names = ["program", "other"];
function labels() {
  names.forEach(
    (id, i) =>
      ($(id).querySelector("span")!.textContent =
        pilots[i].name.toLowerCase() +
        "." +
        (languages[i] === "js" ? "js" : "py")),
  );
}
function tab(selected: number) {
  const work = selected === 2;
  for (const [i, id] of [...names, "workshop"].entries())
    press(id, i === selected);
  press("workshopChip", work);
  $("mechanics").hidden = !work;
  $("edit").hidden = work;
  if (!work) {
    active = selected;
    build = builds[active];
    editor.abrir(docs[key(active, languages[active])]);
    editor.refrescar();
    refreshSlots();
    marked = -1;
    dirty = true;
    buildEvents();
  }
  $("subject").textContent = $("owner").textContent = pilots[active].name;
  workshop();
}
for (const [i, id] of [...names, "workshop"].entries())
  $(id).onclick = () => tab(i);
$("workshopChip").onclick = () => tab($("mechanics").hidden ? 2 : active);
const docs: Record<string, Documento> = {};
pilots.forEach((pilot, i) => {
  for (const lenguaje of ["js", "python"] as const) {
    const id = key(i, lenguaje);
    let texto = pilot[lenguaje];
    try {
      texto = localStorage.getItem(id) ?? texto;
    } catch {}
    docs[id] = { id, lenguaje, texto, revision: 0 };
  }
});
configurar({ acorn, lezer, codemirror: (window as any).CMGCodeMirror });
const editor = CMGEditor.crear({
  raiz: $("source"),
  documento: docs[key(0, "js")],
  forma: "escritorio",
  adaptadores: { js: CMGAdaptadorJS, python: CMGAdaptadorPython },
  proveedor: {
    funciones: () => [
      { grupo: "Motor", nombre: "mover", firma: ["avance", "giro"] },
    ],
    atajos,
    vocabulario: () => ({
      objetos: [],
      funciones: ["mover"],
      propiedades: [
        "centro",
        "distancia",
        "borde",
        "angulo",
        "velocidad",
        "tiempo",
      ],
    }),
  },
  ...({ iconos } as {}),
  alCambiar(doc) {
    docs[doc.id] = doc;
    try {
      localStorage.setItem(doc.id, doc.texto);
    } catch {}
    invalidate();
  },
  alCambiarLenguaje({ documento, lenguaje }) {
    docs[documento.id] = documento;
    languages[active] = lenguaje as Lang;
    labels();
    invalidate();
    return docs[key(active, lenguaje)];
  },
});
$("restore").onclick = () => {
  if (!confirm("¿Restaurar el programa de ejemplo de este lenguaje?")) return;
  const doc = editor.documento(),
    texto = pilots[active][doc.lenguaje as Lang];
  editor.abrir({ ...doc, texto, revision: doc.revision + 1 });
  docs[doc.id] = editor.documento();
  try {
    localStorage.setItem(doc.id, texto);
  } catch {}
  invalidate();
};
const refreshSlots = library(editor, () => active);
$("source").addEventListener("cmg:lenguaje", () => refreshSlots());
$("settings").onclick = () =>
  press("settings", $("source").classList.toggle("options"));
$("maximize").onclick = () => {
  const on = $("main").classList.toggle("max");
  press("maximize", on);
  $("maximize").replaceChildren(createElement(on ? Minimize2 : Maximize2));
  $("maximize").title = on ? "Volver a la arena" : "Maximizar el código";
  editor.refrescar();
  dirty = true;
};
function format(n: number) {
  return "00:" + (n / HZ).toFixed(2).padStart(5, "0");
}
const short = (n: number) => "0:" + (n / HZ).toFixed(2).padStart(5, "0");
let marked = -1;
const fmt = (n: number) => Number(n.toFixed(2)).toString();
let changeSteps: number[][] = [[], []],
  previous: number | undefined,
  next: number | undefined;
function showInstruction() {
  if (marked < 1) return;
  const pos = editor
    .documento()
    .texto.split("\n")
    .slice(0, marked - 1)
    .reduce((n, l) => n + l.length + 1, 0);
  editor.fachada.motorTexto?.mostrar(pos);
}
$("locate").onclick = () => {
  pause();
  if ($("edit").hidden) tab(active);
  render();
  showInstruction();
};
function jump(to?: number) {
  if (to === undefined) return;
  tick = to;
  if ($("edit").hidden) tab(active);
  pause();
  render();
  showInstruction();
}
$("backLine").onclick = () => jump(previous);
$("nextLine").onclick = () => jump(next);

// ---------- Sucesos de la repetición ----------
type Event = { t: number; text: string; kind: "hit" | "line" | "end" };
let events: Event[] = [];
function buildEvents() {
  events = [];
  if (run) {
    const r = run;
    r.frames.forEach(
      (f, t) => f.hit && events.push({ t, text: "contacto", kind: "hit" }),
    );
    for (const t of changeSteps[active]) {
      const line = r.frames[t].bots[active].line;
      if (t && line)
        events.push({
          t,
          text: pilots[active].name + " · orden L" + line,
          kind: "line",
        });
    }
    events.push({ t: r.frames.length - 1, text: r.result, kind: "end" });
    events.sort((a, b) => a.t - b.t);
  }
  $("marks").replaceChildren(
    ...events
      .filter((e) => e.kind !== "line")
      .map((e) => {
        const m = document.createElement("span");
        m.className = e.kind === "end" ? "out" : "";
        m.style.left = (e.t / Number(input("time").max)) * 100 + "%";
        m.title = short(e.t) + " · " + e.text;
        return m;
      }),
  );
  recent = "";
  panelKey = "";
}
let recent = "";
function eventButton(e: Event) {
  const b = document.createElement("button");
  b.textContent = short(e.t) + " · " + e.text;
  b.onclick = () => jump(e.t);
  return b;
}
function showRecent(n: number) {
  const list = events.filter((e) => e.t <= n).slice(-3);
  const key = list.map((e) => e.t + e.text).join();
  if (key === recent) return;
  recent = key;
  $("events").replaceChildren(
    ...list.map((e) => {
      const li = document.createElement("li");
      li.append(eventButton(e));
      return li;
    }),
  );
}

// ---------- Consola ----------
type Log = { kind: "info" | "warn" | "err"; text: string };
const logs: Log[] = [];
function log(kind: Log["kind"], text: string) {
  const time = new Date().toLocaleTimeString("es", { hour12: false });
  logs.push({ kind, text: time + " · " + text });
  if (logs.length > 60) logs.shift();
  panelKey = "";
  dirty = true;
}

// ---------- Panel de pestañas ----------
const PANELS = {
  ins: { label: "Inspector", hint: "funciones y propiedades" },
  con: { label: "Consola", hint: "simulación y errores" },
  suc: { label: "Sucesos", hint: "contactos y órdenes" },
} as const;
type PanelId = keyof typeof PANELS;
let open: PanelId[] = ["ins", "con"],
  current: PanelId = "ins",
  panelKey = "";
let reading: Record<string, number> = {};
function drawTabs() {
  $("ptabs").replaceChildren(
    ...open.map((id) => {
      const wrap = document.createElement("span");
      const t = document.createElement("button");
      t.className = "tab";
      t.setAttribute("role", "tab");
      t.setAttribute("aria-selected", String(id === current));
      t.textContent = PANELS[id].label;
      t.onclick = () => {
        current = id;
        drawTabs();
      };
      const x = document.createElement("button");
      x.className = "x";
      x.textContent = "×";
      x.setAttribute("aria-label", "Cerrar " + PANELS[id].label);
      x.title =
        open.length > 1 ? "Cerrar pestaña" : "Necesitas al menos una pestaña";
      x.disabled = open.length < 2;
      x.onclick = () => {
        open = open.filter((o) => o !== id);
        if (current === id) current = open[0];
        drawTabs();
      };
      wrap.append(t, x);
      return wrap;
    }),
  );
  const rest = (Object.keys(PANELS) as PanelId[]).filter(
    (id) => !open.includes(id),
  );
  $("addMenu").replaceChildren(
    ...(rest.length
      ? rest.map((id) => {
          const b = document.createElement("button");
          b.setAttribute("role", "menuitem");
          b.innerHTML = "<span></span><small></small>";
          b.children[0].textContent = PANELS[id].label;
          b.children[1].textContent = PANELS[id].hint;
          b.onclick = () => {
            open.push(id);
            current = id;
            $("addMenu").hidden = true;
            drawTabs();
          };
          return b;
        })
      : [
          Object.assign(document.createElement("p"), {
            textContent: "Ya están todas abiertas",
          }),
        ]),
  );
  panelKey = "";
  dirty = true;
}
$("addTab").onclick = (e) => {
  e.stopPropagation();
  $("addMenu").hidden = !$("addMenu").hidden;
};
document.addEventListener("pointerdown", (e) => {
  if (!(e.target as Element).closest("#addMenu, #addTab"))
    $("addMenu").hidden = true;
});
function item(text: string, cls: string, note = "", onclick?: () => void) {
  const el = document.createElement(onclick ? "button" : "div");
  el.className = "it";
  el.innerHTML = "<span></span><small></small>";
  el.children[0].textContent = text;
  el.children[0].className = cls;
  el.children[1].textContent = note;
  if (onclick) el.onclick = onclick;
  return el;
}
function drawPanel() {
  const props = [
    "angulo",
    "borde",
    "distancia",
    "centro",
    "velocidad",
    "tiempo",
  ];
  const key =
    current +
    "|" +
    (current === "ins" ? props.map((k) => reading[k]?.toFixed(2)).join() : "") +
    (current === "suc" ? events.length + recent : "") +
    (current === "con" ? logs.length + (logs.at(-1)?.text ?? "") : "");
  if (key === panelKey) return;
  panelKey = key;
  const body = $("pbody");
  body.classList.toggle("list", current !== "ins");
  if (current === "ins") {
    const units: Record<string, string> = {
      angulo: "rad",
      centro: "rad",
      borde: "m",
      distancia: "m",
      velocidad: "m/s",
      tiempo: "s",
    };
    body.replaceChildren(
      item("mover(avance, giro)", "fn", "[−1, 1]", () =>
        editor.insertar(
          languages[active] === "python" ? "mover(1, 0)" : "mover(1, 0);",
        ),
      ),
      ...props.map((k) =>
        item(k, "pr", (reading[k] ?? 0).toFixed(2) + " " + units[k], () =>
          editor.insertar(k),
        ),
      ),
    );
  } else if (current === "con") {
    body.replaceChildren(
      ...(logs.length
        ? logs.map((l) => item(l.text, l.kind))
        : [
            Object.assign(document.createElement("p"), {
              className: "empty",
              textContent: "Aquí aparecen la simulación y los errores.",
            }),
          ]),
    );
    body.scrollTop = body.scrollHeight;
  } else {
    body.replaceChildren(
      ...(events.length
        ? events.map((e) => {
            const b = eventButton(e);
            b.className = "it";
            b.innerHTML = "<span></span><small></small>";
            b.children[0].textContent = short(e.t) + " · " + e.text;
            b.children[0].className =
              e.kind === "hit" ? "info" : e.kind === "end" ? "warn" : "pr";
            return b;
          })
        : [
            Object.assign(document.createElement("p"), {
              className: "empty",
              textContent: "Ejecuta para ver los sucesos del duelo.",
            }),
          ]),
    );
  }
}

// ---------- Ventanas flotantes y ancladas ----------
function setDock(win: HTMLElement, floating: boolean) {
  win.classList.toggle("floating", floating);
  win.classList.toggle("docked", !floating);
  win.removeAttribute("style");
  if (floating) $("arena").append(win);
  else if (win.id === "data") $("dock").prepend(win);
  else $("dock").append(win);
  const btn = win.querySelector<HTMLButtonElement>(".dockbtn")!;
  const label = floating
    ? "Anclar a la ventana de código"
    : "Hacer flotante sobre la arena";
  btn.title = label;
  btn.setAttribute("aria-label", label);
  btn.replaceChildren(
    createElement(floating ? ArrowDownToLine : PictureInPicture2),
  );
  dirty = true;
}
for (const win of document.querySelectorAll<HTMLElement>(".win")) {
  win.querySelector<HTMLButtonElement>(".dockbtn")!.onclick = () =>
    setDock(win, !win.classList.contains("floating"));
  const head = win.querySelector<HTMLElement>(".winhead")!;
  head.addEventListener("pointerdown", (e) => {
    if (
      !win.classList.contains("floating") ||
      (e.target as Element).closest("button")
    )
      return;
    const box = $("arena").getBoundingClientRect(),
      r = win.getBoundingClientRect(),
      dx = e.clientX - r.left,
      dy = e.clientY - r.top;
    head.setPointerCapture(e.pointerId);
    win.classList.add("dragging");
    const move = (m: PointerEvent) => {
      const x = Math.max(
        0,
        Math.min(box.width - r.width, m.clientX - box.left - dx),
      );
      const y = Math.max(
        0,
        Math.min(box.height - 40, m.clientY - box.top - dy),
      );
      Object.assign(win.style, {
        left: x + "px",
        top: y + "px",
        right: "auto",
        bottom: "auto",
      });
    };
    const up = () => {
      win.classList.remove("dragging");
      head.removeEventListener("pointermove", move);
      head.removeEventListener("pointerup", up);
    };
    head.addEventListener("pointermove", move);
    head.addEventListener("pointerup", up);
  });
}
setDock($("data"), true);
setDock($("panel"), false);
drawTabs();
$("showData").onclick = () => {
  const show = $("data").hasAttribute("hidden");
  $("data").hidden = !show;
  press("showData", show);
};

// ---------- Velocidad ----------
let speed = 1;
for (const b of $("speed").querySelectorAll<HTMLButtonElement>("button"))
  b.onclick = () => {
    speed = Number(b.dataset.speed);
    for (const o of $("speed").querySelectorAll("button"))
      o.setAttribute("aria-pressed", String(o === b));
  };
let attempts = 0;

function render() {
  dirty = false;
  const n = Math.floor(tick),
    f = run?.frames[n] ?? first;
  if (!f) return;
  const step = decisionAt(n);
  const b = (run?.frames[step] ?? f).bots[active];
  let impact;
  for (let j = n; run && j >= 0 && j > n - 30; j--)
    if (run.frames[j].hit) {
      impact = { age: (n - j) / HZ, f: run.frames[j] };
      break;
    }
  const coords = scene.draw(f, scan, impact, cinema);
  coords.forEach(({ x, y }, i) => {
    const tag = $(i ? "oni" : "kiro");
    tag.style.left = x + "px";
    tag.style.top = y + "px";
    tag.hidden = f.bots[i].p.y < 0;
  });
  const line = run ? b.line : 0;
  const steps = changeSteps[active];
  const from = steps.findIndex((start) => start >= n);
  previous = steps[(from < 0 ? steps.length : from) - 1];
  next = changeSteps[active].find((start) => start > n);
  input("backLine").disabled = previous === undefined;
  input("nextLine").disabled = next === undefined;
  input("locate").disabled = !line;
  $("locate").textContent = !run
    ? "Ejecuta para ver la orden"
    : line
      ? "L" + line + "   mover(" + fmt(b.drive) + ", " + fmt(b.turn) + ")"
      : "Sin orden · motor en reposo";
  $("hz").textContent = run ? readingTime(step) + " · 20 Hz" : "Inicio · 20 Hz";
  $("bearingRad").textContent = fmt(b.angulo) + " rad";
  $("side").textContent = describeAngle(b.angulo);
  $("center").textContent = fmt(b.centro) + " rad";
  $("bearing").style.color = active ? "var(--oni)" : "var(--accent)";
  reading = {
    angulo: b.angulo,
    borde: b.borde,
    distancia: b.distancia,
    centro: b.centro,
    velocidad: b.velocidad,
    tiempo: step / HZ,
  };
  showRecent(n);
  drawPanel();
  $("ray").setAttribute(
    "transform",
    "rotate(" + (-180 * b.angulo) / Math.PI + ")",
  );
  $("arc").setAttribute(
    "d",
    "M0 -23 A23 23 0 0 " +
      (b.angulo > 0 ? 0 : 1) +
      " " +
      -23 * Math.sin(b.angulo) +
      " " +
      -23 * Math.cos(b.angulo),
  );
  if (line !== marked) {
    marked = line;
    editor.marcas(
      editor.documento().revision,
      line ? [{ clase: "corre", linea: line }] : [],
    );
  }
  $("clock").textContent = "T+" + format(n);
  $("now").textContent = short(n);
  input("time").value = String(n);
  $("time").style.setProperty(
    "--fill",
    (n / Number(input("time").max)) * 100 + "%",
  );
  for (const [id, v, unit] of [
    ["velocity", b.velocidad, "m/s"],
    ["distance", b.distancia, "m"],
    ["edge", b.borde, "m"],
  ] as const) {
    $(id).innerHTML = v.toFixed(2) + " <small>" + unit + "</small>";
  }
  $("angles").hidden = !scan;
  $("angles").textContent =
    "angulo  " +
    b.angulo.toFixed(2) +
    " rad   /   giro  " +
    (run ? b.turn : 0).toFixed(2);
  const done = run && n >= run.frames.length - 1;
  $("result").hidden = !done;
  if (done) $("result").textContent = run!.result;
}
function controls() {
  const done = run && tick >= run.frames.length - 1;
  $("play").replaceChildren(
    createElement(playing ? Pause : Play),
    playing ? "Pausar" : done ? "Repetir" : tick ? "Continuar" : "Ejecutar",
  );
  $("play").title = playing ? "Pausar" : "Ejecutar o continuar";
  ($("play") as HTMLButtonElement).disabled = !!worker;
  $("status").textContent = worker
    ? "Calculando"
    : playing
      ? "En marcha"
      : done
        ? "Fin del duelo"
        : tick
          ? "En pausa"
          : "Listo";
  $("status").classList.toggle("live", playing);
  const end = run ? run.frames.length - 1 : 1800;
  input("time").max = String(end);
  input("time").disabled = !run;
  $("duration").textContent = short(end);
  $("timeline").style.setProperty("--second", (HZ / end) * 100 + "%");
  dirty = true;
}
function pause() {
  playing = false;
  controls();
}
function stopWorker() {
  clearTimeout(timeout);
  worker?.terminate();
  worker = undefined;
}
function invalidate() {
  stopWorker();
  run = undefined;
  changeSteps = [[], []];
  if (events.length) buildEvents();
  tick = 0;
  $("error").hidden = true;
  pause();
}
function fail(msg: string) {
  invalidate();
  log("err", msg);
  $("error").hidden = false;
  $("error").textContent = msg;
}
function simulate(auto: boolean, initial = false, singleStep = false) {
  stopWorker();
  const [me, other] = pilots.map((_, i) => ({
    build: builds[i],
    code: docs[key(i, languages[i])].texto,
    lang: languages[i],
  }));
  worker = new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
  });
  worker.onmessage = ({ data }) => {
    stopWorker();
    if (data.error) return fail(data.error);
    console.info(
      "Rapier",
      data.frames.length - 1,
      "pasos en",
      Math.round(data.ms),
      "ms",
    );
    first = data.frames[0];
    if (!initial || (me.code === pilots[0].js && other.code === pilots[1].js))
      run = data;
    if (run) changeSteps = [changes(run, 0), changes(run, 1)];
    if (!initial) {
      attempts++;
      $("attempt").textContent = "Intento " + attempts + " · sumo 02";
    }
    log(
      "info",
      (initial ? "Exhibición" : "Simulación") +
        " · " +
        (data.frames.length - 1) +
        " pasos en " +
        Math.round(data.ms) +
        " ms" +
        (run ? " · " + run.result : ""),
    );
    if (singleStep) tick = 1;
    playing = auto;
    controls();
    buildEvents();
  };
  worker.onerror = (e) => fail(e.message || "No se pudo cargar la simulación.");
  timeout = window.setTimeout(
    () => fail("La simulación superó el límite de 12 segundos."),
    12000,
  );
  worker.postMessage(initial ? exhibition() : { ...me, opponent: other });
  controls();
}
$("play").onclick = () => {
  if (playing) return pause();
  $("error").hidden = true;
  beep(800, 0.2);
  if (!run) return simulate(true);
  if (tick >= run.frames.length - 1) tick = 0;
  playing = true;
  controls();
};
$("reset").onclick = () => {
  if (first) stopWorker();
  tick = 0;
  pause();
};
$("step").onclick = () => {
  if (!run) {
    if (!worker) simulate(false, false, true);
    return;
  }
  tick = Math.min(Math.floor(tick) + 1, run.frames.length - 1);
  pause();
};
input("time").oninput = () => {
  tick = input("time").valueAsNumber;
  pause();
};
function mode(on: boolean, film = false) {
  cinema = film;
  press("cine", film);
  $("arena").classList.toggle("cine", film);
  scene.reset();

  scan = on;
  press("physical", !on && !film);
  press("scan", on);
  $("legend").hidden = !on;
  $("arena").classList.toggle("scan", scan);
  dirty = true;
}
$("cine").onclick = () => mode(false, true);
mode(false, true);
$("scan").onclick = () => mode(true);
$("physical").onclick = () => mode(false);
$("home").onclick = () => {
  scene.reset();
  dirty = true;
};
$("plus").onclick = () => {
  scene.scale(1.13);
  dirty = true;
};
$("minus").onclick = () => {
  scene.scale(1 / 1.13);
  dirty = true;
};
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) {
    scene.orbit(e.movementX, e.movementY);
    dirty = true;
  }
};
canvas.onwheel = (e) => {
  e.preventDefault();
  scene.scale(Math.exp(-e.deltaY * 0.001));
  dirty = true;
};
new ResizeObserver(() => (dirty = true)).observe(canvas);
let last = performance.now();
function loop(now: number) {
  if (playing && run) {
    const was = Math.floor(tick);
    tick = Math.min(
      run.frames.length - 1,
      tick + Math.min(400, now - last) * HZ * 0.001 * speed,
    );
    for (let i = was + 1; i <= tick; i++)
      if (run.frames[i].hit) beep(190, 0.32, 0.4);
    if (tick >= run.frames.length - 1) {
      pause();
      beep(540, 0.65);
    }
    dirty = was !== Math.floor(tick) || dirty;
  }
  last = now;
  if (dirty) render();
  requestAnimationFrame(loop);
}
simulate(false, true);
requestAnimationFrame(loop);

const lessons = $("lessons") as HTMLDialogElement;
const pages = import.meta.glob("../guias/*.html", {
  query: "?raw",
  import: "default",
  eager: true,
});
function learn(mode: string) {
  pause();
  guide.close();
  const file = pages["../guias/" + mode + ".html"];
  if (typeof file !== "string") return;
  for (const el of document.querySelectorAll<HTMLButtonElement>(
    "#lessons [data-mode]",
  ))
    el.setAttribute("aria-pressed", String(el.dataset.mode === mode));
  ($("lesson") as HTMLIFrameElement).srcdoc = file;
  if (!lessons.open) lessons.showModal();
}
$("dismiss").onclick = () => lessons.close();
$("learn").onclick =
  $("explain").onclick =
  $("bearing").onclick =
    () => learn("sumo");
for (const el of document.querySelectorAll<HTMLButtonElement>(
  "#lessons [data-mode]",
))
  el.onclick = () => learn(el.dataset.mode!);
