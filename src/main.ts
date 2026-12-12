import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "../vendor/editor/estilos/tema.css";
import "../vendor/editor/estilos/editor.css";
import "../vendor/editor/estilos/edicion.css";
import "../vendor/editor/estilos/autonomo.css";
import "../vendor/editor/estilos/codemirror.css";
import "./style.css";
import {
  createIcons,
  createElement,
  Box,
  CodeXml,
  CircleHelp,
  VolumeX,
  Volume2,
  Maximize,
  ScanLine,
  Minus,
  Plus,
  Focus,
  Mouse,
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Wrench,
  Bot,
  BookOpen,
  Activity,
  Gauge,
  MoveHorizontal,
  CircleDashed,
  X,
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
import { defaults, standard, HZ, type Build } from "./config";
import type { Run, Frame } from "./duel";
import { createScene } from "./art";

const $ = (id: string) => document.getElementById(id)!;
const input = (id: string) => $(id) as HTMLInputElement;
const press = (id: string, on: boolean) =>
  $(id).setAttribute("aria-pressed", String(on));
createIcons({
  icons: {
    Box,
    CodeXml,
    CircleHelp,
    VolumeX,
    Maximize,
    ScanLine,
    Minus,
    Plus,
    Focus,
    Mouse,
    Play,
    RotateCcw,
    StepForward,
    Wrench,
    Bot,
    BookOpen,
    Activity,
    Gauge,
    MoveHorizontal,
    CircleDashed,
    X,
  },
});
const canvas = $("world") as HTMLCanvasElement;
const scene = createScene(canvas);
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

const build = { ...standard };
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
}
workshop();
$("factory").onclick = () => {
  Object.assign(build, standard);
  workshop();
  invalidate();
};
function tab(work: boolean) {
  press("program", !work);
  press("workshop", work);
  $("mechanics").hidden = !work;
  $("edit").hidden = work;
  $("restore").hidden = work;
  if (!work) editor.refrescar();
}
$("program").onclick = () => tab(false);
$("workshop").onclick = () => tab(true);
const docs: Record<string, Documento> = {};
for (const [lang, code] of Object.entries(defaults)) {
  let texto = code;
  try {
    texto = localStorage.getItem("sumo.v1." + lang) ?? code;
  } catch {}
  docs[lang] = { id: "kiro." + lang, lenguaje: lang, texto, revision: 0 };
}
configurar({ acorn, lezer, codemirror: (window as any).CMGCodeMirror });
const editor = CMGEditor.crear({
  raiz: $("source"),
  documento: docs.js,
  forma: "escritorio",
  adaptadores: { js: CMGAdaptadorJS, python: CMGAdaptadorPython },
  proveedor: {
    funciones: () => [
      { grupo: "Motor", nombre: "mover", firma: ["avance", "giro"] },
    ],
    vocabulario: () => ({
      objetos: [],
      funciones: ["mover"],
      propiedades: ["distancia", "borde", "angulo", "velocidad", "tiempo"],
    }),
  },
  alCambiar(doc) {
    docs[doc.lenguaje] = doc;
    try {
      localStorage.setItem("sumo.v1." + doc.lenguaje, doc.texto);
    } catch {}
    invalidate();
  },
  alCambiarLenguaje({ documento, lenguaje }) {
    docs[documento.lenguaje] = documento;
    invalidate();
    return docs[lenguaje];
  },
});
$("restore").onclick = () => {
  if (!confirm("¿Restaurar el programa de ejemplo de este lenguaje?")) return;
  const doc = editor.documento(),
    texto = defaults[doc.lenguaje as keyof typeof defaults];
  editor.abrir({ ...doc, texto, revision: doc.revision + 1 });
  try {
    localStorage.setItem("sumo.v1." + doc.lenguaje, texto);
  } catch {}
  invalidate();
};
function format(n: number) {
  return "00:" + (n / HZ).toFixed(2).padStart(5, "0");
}
let marked = -1;
function render() {
  dirty = false;
  const n = Math.floor(tick),
    f = run?.frames[n] ?? first;
  if (!f) return;
  const b = f.bots[0];
  let impact;
  for (let j = n; run && j >= 0 && j > n - 30; j--)
    if (run.frames[j].hit) {
      impact = { age: (n - j) / HZ, f: run.frames[j] };
      break;
    }
  const coords = scene.draw(f, scan, impact);
  coords.forEach(({ x, y }, i) => {
    const tag = $(i ? "oni" : "kiro");
    tag.style.left = x + "px";
    tag.style.top = y + "px";
    tag.hidden = f.bots[i].p.y < 0;
  });
  const line = run && n ? b.line : 0;
  if (line !== marked) {
    marked = line;
    editor.marcas(
      editor.documento().revision,
      line ? [{ clase: "corre", linea: line }] : [],
    );
  }
  $("clock").textContent = format(n);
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
    (n ? b.turn : 0).toFixed(2);
  const drive = n ? b.drive : 0;
  ($("motor") as HTMLMeterElement).value = Math.abs(drive);
  $("throttle").textContent = Math.round(drive * 100) + "%";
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
  $("duration").textContent = format(end);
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
  tick = 0;
  $("error").hidden = true;
  pause();
}
function fail(msg: string) {
  invalidate();
  $("error").hidden = false;
  $("error").textContent = msg;
}
function simulate(auto: boolean, initial = false, singleStep = false) {
  stopWorker();
  const doc = editor.documento();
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
    if (!initial || doc.texto === defaults.js) run = data;
    if (singleStep) tick = 1;
    playing = auto;
    controls();
  };
  worker.onerror = (e) => fail(e.message || "No se pudo cargar la simulación.");
  timeout = window.setTimeout(
    () => fail("La simulación superó el límite de 12 segundos."),
    12000,
  );
  worker.postMessage({
    code: initial ? defaults.js : doc.texto,
    lang: doc.lenguaje,
    build,
  });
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
function mode(on: boolean) {
  scan = on;
  press("physical", !on);
  press("scan", on);
  $("legend").hidden = !on;
  $("arena").classList.toggle("scan", scan);
  dirty = true;
}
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
      tick +
        Math.min(400, now - last) * HZ * 0.001 * Number(input("speed").value),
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
