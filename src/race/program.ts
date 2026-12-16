import * as acorn from "acorn";
import * as lezer from "@lezer/python";
import { crearPython, preludio } from "../../vendor/lenguaje/index.js";
import { crearInterprete } from "../../vendor/interprete/index.js";
import type { RaceJob } from "./setup";

export type Sensors = {
  tiempo: number;
  charco: boolean;
  agarre: number;
  aguaDelante: boolean;
  pista: number;
  velocidad: number;
  lateral: number;
  borde: number;
  angulo: number;
  distancia: number;
  turbo: number;
  aire: boolean;
  vida: number;
  listo: boolean;
  boxes: boolean;
  vuelta: number;
  puesto: number;
  pendiente: number;
  meta: number;
};
export const idle = () => ({
  drive: 0,
  turn: 0,
  line: 0,
  boost: false,
  activate: false,
});
export type Order = ReturnType<typeof idle>;
export const limit = (v: number, max = 1) => Math.max(-max, Math.min(max, v));

// The outer while is the game clock. Inner loops and functions run entirely
// inside a decision, under the same interpreter budget. Never rewrite strings,
// comments or line breaks. Also cover single statements and early exits.
function coroutine(source: string) {
  const tree = acorn.parse(source, { ecmaVersion: "latest" });
  const edits: [number, string][] = [];
  function walk(node: any, inTurn = false, inner = false, inSwitch = false) {
    if (!node || typeof node !== "object" || /Function/.test(node.type)) return;
    if (node.type === "WhileStatement" && !inTurn) {
      const body = node.body;
      edits.push([body.start, "{"], [body.end, ";yield 0;}"]);
      walk(body, true);
      return;
    }
    if (
      inTurn &&
      !inner &&
      (node.type === "ContinueStatement" ||
        (!inSwitch && node.type === "BreakStatement"))
    ) {
      edits.push([node.start, "{yield 0;"], [node.end, ";}"]);
      return;
    }
    if (node.type === "LabeledStatement")
      throw Error("Usa ciclos sin etiquetas en carreras");
    const loop = /^(For|ForIn|ForOf|While|DoWhile)Statement$/.test(node.type);
    for (const item of Object.values(node))
      walk(
        item,
        inTurn,
        inner || loop,
        inSwitch || node.type === "SwitchStatement",
      );
  }
  walk(tree);
  if (!edits.length)
    throw Error(
      "Escribe un ciclo principal. Cada vuelta de while avanza 0.1 s.",
    );
  // Nested exits may end at the same offset as the body.
  for (const [offset, insert] of edits.reverse().sort((a, b) => b[0] - a[0]))
    source = source.slice(0, offset) + insert + source.slice(offset);
  return "(function*(){" + source + "\n})()";
}
export function pilot({ lang, code }: Pick<RaceJob, "lang" | "code">) {
  let next = idle();
  const names = ["mover", "impulso", "activar"];
  if (lang === "python") {
    const r = crearPython({ lezer }).traducir(code, {
      funciones: names.map((nombre) => ({ nombre, destino: nombre })),
    });
    if (!r.ok)
      throw Error(
        "Python · Línea " +
          r.diagnosticos[0].linea +
          " · " +
          r.diagnosticos[0].mensaje,
      );
    code = r.js;
  }
  const source = coroutine(code);
  function mover(gas: number, steer: number) {
    if (!Number.isFinite(gas) || !Number.isFinite(steer))
      throw Error("mover necesita dos números finitos");
    next.drive = limit(gas);
    next.turn = limit(steer);
    next.line = vm.medir().linea || 0;
  }
  const vm = crearInterprete({
    acorn,
    presupuesto: 5000,
    globales: {
      __py: preludio(),
      mover,
      impulso() {
        next.boost = true;
      },
      activar() {
        next.activate = true;
      },
    },
  });
  const program = vm.ejecutar(source);
  return {
    close: () => vm.liberar(),
    decide(s: Sensors) {
      Object.assign(vm.global, s);
      vm.reiniciarPresupuesto();
      next = idle();
      try {
        const state = program.next();
        vm.vaciarTrabajos();
        if (state.done)
          throw Error(
            "Fin de programa. Añade un while permanente para seguir corriendo.",
          );
        return next;
      } catch (e: any) {
        throw Error(
          "Línea " +
            (e.linea || e.loc?.line || vm.medir().linea || "?") +
            " · " +
            (e.code === "CBL_PRESUPUESTO"
              ? "Demasiadas instrucciones en un turno. Revisa los ciclos internos."
              : e.message || String(e)),
        );
      }
    },
  };
}
