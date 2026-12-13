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

import { exhibition } from "./src/config";
import { slots } from "./src/library";
const final = duel(exhibition());
assert.equal(final.result, "Victoria de Kiro");
assert.deepEqual(positions(final), positions(duel(exhibition("python"))));
assert(final.frames.filter((f) => f.hit).length >= 3);
assert(final.frames.some((f) => f.bots[0].drive < 0));
assert.equal(
  duel({ ...exhibition(), code: "mover(-1,0)" }).result,
  "Victoria de Oni",
);
const fn = (slot: number, owner: number) => ({
  slot,
  owner,
  name: "f" + slot + "_" + owner,
  body: "mover(0,0)",
});
const locals = [fn(0, 0), fn(1, 0), fn(2, 0), fn(3, 0)];
const one = [fn(0, -1), ...locals];
assert.deepEqual(
  slots(one, 0).map((f) => f?.name),
  one.map((f) => f.name),
);
const both = [fn(1, -1), ...one];
assert.equal(slots(both, 0).length, 6);
assert.equal(slots(both, 0)[5], locals[3]);
assert.equal(slots(both, 1)[1], both[0]);
assert.equal(slots(both, 1)[2], undefined);
assert.throws(() => slots([...both, fn(4, 0)], 0), /sitio/);
console.log(
  "OK · exhibición en JS y Python, cambio de ganador, reservas globales, desplazamiento y F6",
);

import { readFileSync } from "node:fs";
import { changes, decisionAt, describeAngle } from "./src/decisions";
assert.equal(describeAngle(Math.PI / 2), "90° izq.");
assert.equal(describeAngle(-Math.PI / 2), "90° der.");
assert.equal(describeAngle(0), "De frente");
assert.equal(describeAngle(Math.PI), "Detrás");
assert.equal(decisionAt(44), 42);
assert.deepEqual(changes(final, 0).slice(0, 3), [0, 30, 99]);
assert.deepEqual(changes(final, 1).slice(0, 3), [0, 108, 150]);
for (const [tick, frame] of final.frames.entries()) {
  frame.bots.forEach((b, i) => {
    const sampled = final.frames[decisionAt(tick)].bots[i];
    assert.deepEqual(
      [b.line, b.drive, b.turn],
      [sampled.line, sampled.drive, sampled.turn],
    );
  });
}
const sumo = readFileSync(
  new URL("./guias/sumo.html", import.meta.url),
  "utf8",
);
const examples = [...sumo.matchAll(/^\s*code: ("[^"\n]+"),/gm)].map((m) =>
  JSON.parse(m[1]),
);
assert.equal(examples.length, 6);
for (const code of examples) {
  const match = duel({ ...exhibition(), code });
  assert(match.frames.every((f) => f.bots[0].line > 0));
}
console.log("OK · lecturas a 20 Hz, cambios de línea y seis ejemplos de sumo");
