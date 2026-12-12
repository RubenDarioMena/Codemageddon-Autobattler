import { duel, standard, defaults, ready, HZ } from "./src/duel";
await ready;
const job = { build: standard, lang: "js", code: defaults.js };
const cold = performance.now();
const ref = duel(job);
const steps = ref.frames.length - 1;
console.log(
  "Primer duelo tras cargar WASM:",
  (performance.now() - cold).toFixed(1),
  "ms",
);
const times = Array.from({ length: 30 }, () => {
  const start = performance.now(),
    run = duel(job);
  if (run.frames.length !== ref.frames.length || run.result !== ref.result)
    throw Error("El duelo cambió");
  return performance.now() - start;
}).sort((a, b) => a - b);
console.table({
  duelos: times.length,
  pasosPorDuelo: steps,
  segundosSimulados: steps / HZ,
  medianaMs: +((times[14] + times[15]) / 2).toFixed(2),
  p95Ms: +times[28].toFixed(2),
  pasosPorSegundo: Math.round(
    (times.length * steps * 1000) / times.reduce((a, b) => a + b),
  ),
});
