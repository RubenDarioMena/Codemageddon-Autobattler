// Botonera de trunk con las placas propias del sumo: motor, sensores y maniobras.
import { CMGCatalogo, ICONOS } from "../vendor/editor/index.js";

const svg = (body: string) =>
  `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${body}</svg>`;

export const iconos = {
  ...ICONOS,
  motor: {
    c1: "#4CC38A",
    c2: "#9BE7C0",
    svg: svg(`
      <path class="s1" stroke-width="2.6" stroke-linecap="round" d="M4 16h17"/>
      <path class="t1" d="M19 9.5l9 6.5-9 6.5z"/>
      <circle class="s2" stroke-width="2" cx="8" cy="9" r="3"/>
      <circle class="s2" stroke-width="2" cx="8" cy="23" r="3"/>`),
  },
  sensor: {
    c1: "#F2C14E",
    c2: "#63D2E0",
    svg: svg(`
      <circle class="s2" stroke-width="2.2" cx="16" cy="16" r="12"/>
      <path class="s2" stroke-width="1.6" stroke-dasharray="2 2.4" d="M16 4v24M4 16h24"/>
      <path class="t1" d="M16 7.5l4.2 11.5L16 16.4 11.8 19z"/>
      <circle class="t1" cx="24.5" cy="8" r="2.6"/>`),
  },
  borde: {
    c1: "#E0AE4A",
    c2: "#F0645A",
    svg: svg(`
      <circle class="s1" stroke-width="2.4" cx="16" cy="16" r="12"/>
      <circle class="s1" stroke-width="2" stroke-dasharray="3 3" cx="16" cy="16" r="6.5"/>
      <path class="t2" d="M24 4.5l5 5-3 1.2-3.2-3.2z"/>
      <path class="s2" stroke-width="2.4" stroke-linecap="round" d="M20 12l5.5-5.5"/>`),
  },
  maniobra: {
    c1: "#7FA3FF",
    c2: "#C7D6FF",
    svg: svg(`
      <path class="s1" stroke-width="2.6" stroke-linecap="round" d="M25 16a9 9 0 1 1-2.6-6.4"/>
      <path class="t1" d="M26.5 4.5l.4 8.2-8-1.6z"/>
      <circle class="t2" cx="16" cy="16" r="3"/>`),
  },
};

type Lang = "js" | "python";
const end = (l: Lang) => (l === "js" ? ";" : "");
const word = (ins: string, t: string) => ({
  ico: "sensor",
  t,
  cod: ins,
  simbolo: { ins },
});

function sumo(l: Lang) {
  const py = l === "python";
  const call = (a: string, b: string) => "mover(" + a + ", " + b + ")" + end(l);
  return [
    "|",
    {
      ico: "motor",
      t: "Avanzar · mover(1, 0)",
      b: call("1", "0"),
      variantes: [
        { ico: "motor", t: "Girar hacia el rival", b: call("0", "angulo") },
        { ico: "motor", t: "Embestir al rival", b: call("1", "angulo") },
        { ico: "motor", t: "Retroceder", b: call("-1", "0") },
        { ico: "motor", t: "Volver al centro", b: call("0.5", "centro") },
      ],
    },
    {
      ...word("angulo", "Ángulo al rival (rad)"),
      variantes: [
        word("distancia", "Distancia al rival (m)"),
        word("borde", "Distancia al borde (m)"),
        word("centro", "Ángulo al centro (rad)"),
        word("velocidad", "Velocidad (m/s)"),
        word("tiempo", "Tiempo (s)"),
      ],
    },
    {
      ico: "borde",
      t: "Esquivar el borde",
      b: py
        ? "if borde < 1:\n    mover(-1, 0)\nelse:\n    mover(1, angulo)"
        : "if (borde < 1) {\n  mover(-1, 0);\n} else {\n  mover(1, angulo);\n}",
    },
    {
      ico: "maniobra",
      t: "Función volverAlCentro",
      b: py
        ? "def volverAlCentro():\n    mover(0.5, centro)"
        : "function volverAlCentro() {\n  mover(0.5, centro);\n}",
    },
  ];
}

/** La paleta común de trunk seguida de las placas del sumo. */
export function atajos(lenguaje?: string) {
  const l: Lang = lenguaje === "python" ? "python" : "js";
  return [...CMGCatalogo.atajos(l), ...sumo(l)];
}
