// Desde la raíz del repositorio, ejecutar con node --import tsx scripts/salidas.mjs
import { ready } from "../src/duel.ts";
import { standardKit, FPS } from "../src/race/setup.ts";
import { simulateRace } from "../src/race/sim.ts";

await ready;
const resultados = [];
for (const [turbo, lazo] of [
  [1, 1],
  [0.4, 1],
  [1, 0.4],
  [0.4, 0.4],
  [2, 2],
]) {
  const code = `while (true) {
    mover(1, pista * 1.7);
    if (tiempo >= ${turbo} && !aire && turbo > 0) impulso();
    if (tiempo >= ${lazo} && listo && distancia < 12) activar();
  }`;
  const { frames, position, finish } = simulateRace({
    race: "tierra",
    caos: true,
    kit: standardKit("tierra", true),
    code,
    lang: "js",
  });
  function primeraVez(condicion) {
    const i = frames.findIndex(condicion);
    return i < 0 ? "—" : (i / FPS).toFixed(2);
  }
  resultados.push({
    turbo,
    lazo,
    primerLazo: primeraVez((f) =>
      f.fx.some((e) => e.kind === "lazo" && e.from === 0),
    ),
    chasisAgotado: primeraVez((f) => f.cars[0].life === 0),
    puesto: position,
    meta: Number.isFinite(finish) ? finish.toFixed(2) : "Tiempo agotado",
  });
}
console.table(resultados);
