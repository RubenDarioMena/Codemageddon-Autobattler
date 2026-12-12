import assert from "node:assert/strict";
import { duel, standard, defaults, ready } from "./src/duel";
await ready;
const job = { build: standard, lang: "js", code: defaults.js };
const a = duel(job);
assert.equal(a.result, "Victoria de Kiro");
assert(a.frames.some((f) => f.hit));
assert.equal(a.frames[0].bots[0].line, 9);
assert.deepEqual(duel(job), a, "la repetición cambió");
const py = duel({ ...job, lang: "python", code: defaults.python });
assert.equal(py.result, a.result);
const positions = (run: typeof a) =>
  run.frames.map((f) => f.bots.map((b) => b.p));
assert.deepEqual(positions(py), positions(a));
assert.equal(duel({ ...job, code: "mover(0,0)" }).result, "Victoria de Oni");
assert.equal(
  duel({ ...job, build: { ...standard, grip: 0.3 } }).result,
  "Victoria de Oni",
);
assert.throws(() => duel({ ...job, code: "while(true){}" }), /presupuesto/);
assert.throws(() => duel({ ...job, code: "mover(0,NaN)" }), /finitos/);
assert.throws(() => duel({ ...job, lang: "python", code: "if :" }), /Python/);
console.log(
  "OK · contacto, victoria, repetición exacta, paridad JS/Python, inercia, agarre, presupuesto y errores",
);
